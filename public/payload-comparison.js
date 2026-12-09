// Compare parsed JSON values. Only fixed labels, allowlisted values and counts leave this module.
const roles = new Set(['system', 'developer', 'user', 'assistant', 'model', 'tool', 'function']);
const knownModels = new Set(['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-neon-szn', 'gemini-4-argon', 'gemini-4-argon-szn', 'gemini-4-hydrogen']);
const levels = new Set(['minimal', 'low', 'medium', 'high', 'xhigh', 'auto', 'none']);
const parameters = {
    model: knownModels,
    temperature: 'number', top_p: 'number', top_k: 'number', max_tokens: 'number',
    max_completion_tokens: 'number', frequency_penalty: 'number', presence_penalty: 'number',
    seed: 'number', n: 'number', logprobs: 'boolean', top_logprobs: 'number', stream: 'boolean', 'stream_options.include_usage': 'boolean',
    reasoning_effort: levels, verbosity: levels, stop: null, tools: null, tool_choice: null,
    response_format: null, safetySettings: null,
    'generationConfig.temperature': 'number', 'generationConfig.topP': 'number',
    'generationConfig.topK': 'number', 'generationConfig.maxOutputTokens': 'number',
    'generationConfig.thinkingConfig.thinkingLevel': levels,
    'generationConfig.thinkingConfig.thinkingBudget': 'number',
    'generationConfig.thinkingConfig.includeThoughts': 'boolean',
    'generationConfig.stopSequences': null
};
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const missing = Symbol('missing');

function equal(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function readPayload(source, label) {
    let value;
    try {
        value = JSON.parse(source.trim());
        if (record(value) && typeof value.body === 'string' && !('messages' in value || 'contents' in value))
            value = JSON.parse(value.body);
    } catch {
        throw Error(label + ' · нужен полный JSON. Скопируй объект запроса или массив сообщений целиком.');
    }
    const partial = Array.isArray(value);
    const native = !partial && Array.isArray(value?.contents);
    const turns = partial ? value : native ? value.contents : value?.messages;
    if (!Array.isArray(turns) || turns.some(m => !record(m) || typeof m.role !== 'string' || !('content' in m || 'parts' in m || 'tool_calls' in m || 'function_call' in m))) {
        throw Error(label + ' · ожидается массив сообщений или тело запроса с messages / contents.');
    }
    if (!partial && 'chat_completion_source' in value)
        throw Error(label + ' · это запрос интерфейса SillyTavern к её серверу. Возьми исходящее тело к провайдеру или только массив messages.');
    return {value, partial, turns, native};
}

function contentOf(message) {
    return Object.hasOwn(message, 'content') ? message.content : message.parts;
}

// Count visible text by Unicode code point, excluding media data, URLs and call arguments.
function lengthOf(text) {
    let length = 0;
    for (let i = 0; i < text.length; length++) i += text.codePointAt(i) > 0xffff ? 2 : 1;
    return length;
}

function textLength(content) {
    if (typeof content === 'string') return lengthOf(content);
    const parts = Array.isArray(content) ? content : content?.parts;
    return Array.isArray(parts) ? parts.reduce((n, part) => n + (typeof part?.text === 'string' ? lengthOf(part.text) : 0), 0) : 0;
}

function turnLabel(turn) {
    return (roles.has(turn.role) ? turn.role : 'иная роль') + ' · ' + textLength(contentOf(turn)) + ' зн.';
}

function firstDifference(a, b) {
    let i = 0, count = 0;
    while (i < a.length && i < b.length && a.codePointAt(i) === b.codePointAt(i)) {
        i += a.codePointAt(i) > 0xffff ? 2 : 1;
        count++;
    }
    return count + 1;
}

function compareTurns(a, b) {
    let prefix = 0, tail = 0;
    const limit = Math.min(a.length, b.length);
    while (prefix < limit && equal(a[prefix], b[prefix])) prefix++;
    while (tail < limit - prefix && equal(a[a.length - 1 - tail], b[b.length - 1 - tail])) tail++;
    const lines = ['Сообщения Силли / Звёздочки · ' + a.length + ' / ' + b.length];
    if (prefix === a.length && prefix === b.length) {
        lines.push('Все сообщения и их поля совпадают.');
        return lines;
    }
    lines.push('Совпало подряд в начале · ' + prefix + ', в конце · ' + tail + '.');
    for (let i = prefix; i < Math.max(a.length, b.length) - tail; i++) {
        const x = i < a.length - tail ? a[i] : null, y = i < b.length - tail ? b[i] : null;
        if (equal(x, y)) continue;
        let detail = '';
        if (x && y) {
            const cx = contentOf(x), cy = contentOf(y);
            if (typeof cx === 'string' && typeof cy === 'string' && cx !== cy)
                detail = ' · первое различие в тексте на позиции ' + firstDifference(cx, cy);
            else if (equal(cx, cy)) detail = ' · содержимое совпало, различаются другие поля сообщения';
            else detail = ' · различается содержимое';
        }
        lines.push('#' + (i + 1) + ' · ' + (x ? turnLabel(x) : '—') + ' / ' + (y ? turnLabel(y) : '—') + detail);
    }
    return lines;
}

function field(value, path) {
    for (const key of path.split('.')) {
        if (!record(value) || !Object.hasOwn(value, key)) return missing;
        value = value[key];
    }
    return value;
}

function safeValue(value, rule) {
    if (value === missing) return 'отсутствует';
    if (value === null) return 'null';
    if ((rule === 'number' && Number.isFinite(value)) || (rule === 'boolean' && typeof value === 'boolean')) return String(value);
    if (rule instanceof Set && rule.has(value)) return value;
    if (Array.isArray(value)) return 'элементов ' + value.length;
    return 'присутствует';
}

// Compare unknown keys privately, including extras inside a known configuration object.
function otherFieldsDiffer(left, right, prefix = '') {
    const known = Object.keys(parameters);
    const envelope = ['messages', 'contents', 'system', 'systemInstruction'];
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
        const path = prefix + key;
        const x = Object.hasOwn(left, key) ? left[key] : missing;
        const y = Object.hasOwn(right, key) ? right[key] : missing;
        if (equal(x, y)) continue;
        if (!key.includes('.') && (envelope.includes(path) || known.includes(path))) continue;
        if (!key.includes('.') && known.some(name => name.startsWith(path + '.'))) {
            if (record(x) && record(y)) {
                if (otherFieldsDiffer(x, y, path + '.')) return true;
                continue;
            }
            // An explicit empty container also differs from an omitted one.
            const only = x === missing ? y : y === missing ? x : null;
            if (record(only) && Object.keys(only).length && !otherFieldsDiffer(only, {}, path + '.')) continue;
        }
        return true;
    }
    return false;
}

export function comparePayloads(sillySource, starlightSource) {
    const a = readPayload(sillySource, 'Силли'), b = readPayload(starlightSource, 'Звёздочка');
    const lines = ['Сверка запросов · Силли / Звёздочка', ...compareTurns(a.turns, b.turns)];
    if (a.partial || b.partial) {
        const sides = [a.partial && 'Силли', b.partial && 'Звёздочка'].filter(Boolean).join(' и ');
        lines.push('Только массив сообщений (' + sides + '). Сравнение параметров и всего тела недоступно.');
        return lines.join('\n');
    }
    const bodyMatch = equal(a.value, b.value);
    lines.push('', 'Тело запроса (поля и значения JSON) · ' + (bodyMatch ? 'совпадает' : 'различается'));
    if (a.native !== b.native) lines.push('Разная структура истории · messages / contents.');
    for (const path of ['system', 'systemInstruction']) {
        const x = field(a.value, path), y = field(b.value, path);
        if (x === missing && y === missing) continue;
        const label = v => v === missing ? 'отсутствует' : textLength(v) + ' зн.';
        lines.push(path + ' · ' + label(x) + ' / ' + label(y) + (equal(x, y) ? ' · совпадает' : ' · различается'));
    }
    for (const [path, rule] of Object.entries(parameters)) {
        const x = field(a.value, path), y = field(b.value, path);
        if (x === missing && y === missing) continue;
        lines.push(path + ' · ' + safeValue(x, rule) + ' / ' + safeValue(y, rule) + (equal(x, y) ? ' · совпадает' : ' · различается'));
    }
    if (!bodyMatch && otherFieldsDiffer(a.value, b.value))
        lines.push('Есть различия в других полях. Их имена и значения скрыты.');
    return lines.join('\n');
}

export function mountPayloadComparison(host, loadLatest) {
    function element(tag, text, cls) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (cls) node.className = cls;
        return node;
    }
    function button(text, action) {
        const node = element('button', text);
        node.type = 'button';
        node.addEventListener('click', action);
        return node;
    }

    const card = element('details', '', 'panel-card payload-comparison');
    const setup = element('div', '', 'payload-inputs');
    const status = element('p', '', 'panel-note');
    status.setAttribute('role', 'status');
    const report = element('textarea');
    report.rows = 10;
    report.readOnly = true;
    report.setAttribute('aria-label', 'Отчёт без текста');
    const output = element('div', '', 'payload-output');
    output.hidden = true;
    function invalidate() {
        output.hidden = true;
        report.value = '';
        status.textContent = '';
    }

    function input(label, loader) {
        const group = element('div', '', 'payload-input');
        const field = element('label', label, 'library-field');
        const area = element('textarea');
        area.rows = 3;
        area.placeholder = 'Вставь JSON';
        area.spellcheck = false;
        area.autocomplete = 'off';
        field.append(area);
        const fileLabel = element('label', 'Открыть файл', 'library-field');
        const file = element('input');
        file.type = 'file';
        file.setAttribute('aria-label', label + ' · открыть файл');
        file.accept = '.json,.txt,.log,application/json,text/plain';
        fileLabel.append(file);
        group.append(field, fileLabel);
        setup.append(group);
        let version = 0;
        area.oninput = () => { version++; file.value = ''; invalidate(); };
        async function load(read, errorMessage) {
            const ticket = ++version;
            invalidate();
            area.value = '';
            status.textContent = 'Чтение…';
            try {
                const source = await read();
                if (ticket !== version) return;
                area.value = source;
                invalidate();
            } catch {
                if (ticket === version) status.textContent = errorMessage;
            }
        }
        file.onchange = () => {
            const selected = file.files[0];
            if (selected) load(() => selected.text(), label + ' · не удалось прочитать файл.');
        };
        if (loader) group.append(button('Взять последний payload', () => {
            file.value = '';
            load(loader, 'Последний payload этой истории уже недоступен. Можно вставить сохранённую копию.');
        }));
        return area;
    }

    const silly = input('Силли'), starlight = input('Звёздочка', loadLatest);
    const compare = button('Сравнить запросы', () => {
        invalidate();
        try {
            report.value = comparePayloads(silly.value, starlight.value);
            output.hidden = false;
            status.textContent = 'Готово. Можно отправить отчёт ниже.';
        } catch (error) {
            status.textContent = error instanceof RangeError ? 'Слишком глубокая вложенность JSON.' : error.message;
        }
    });
    const copy = button('Копировать отчёт без текста', async () => {
        try {
            await navigator.clipboard.writeText(report.value);
            status.textContent = 'Отчёт скопирован.';
        } catch {
            report.focus();
            report.select();
            status.textContent = 'Отчёт выделен. Нажми «Копировать» в меню устройства.';
        }
    });
    output.append(report, copy);
    card.append(element('summary', 'Сверить с SillyTavern'), element('p',
        'Открой сохранённые запросы или вставь JSON. Подойдёт и массив messages. Сравнение выполняется на этом устройстве.', 'panel-note'),
        setup, compare, status, output);
    host.append(card);
    return card;
}
