import {LibraryError} from './library-store.js';
import {cardCompatibility} from './card-compatibility.js';

// Integration boundary only; metadata encoding is the original upstream implementation.
export async function exportCharacterPng(record,asset){
 if(record.kind!=='character'||!record.portrait)throw new LibraryError('Для экспорта нужен персонаж с PNG-портретом',400);
 const check=cardCompatibility(record.payload);
 if(!check.compatible||![2,3].includes(check.version)||!record.payload.data)throw new LibraryError('Для PNG-экспорта нужна полная карточка V2 или V3',400);
 const image=await asset(record.portrait);
 if(image.type!=='image/png')throw new LibraryError('Для экспорта выбери PNG-портрет',400);
 const data=JSON.stringify(record.payload);
 if(Buffer.byteLength(data,'utf8')>3*1024*1024)throw new LibraryError('Слишком большая карточка для PNG-экспорта',413);
 const {write}=await import('../vendor/sillytavern/src/character-card-parser.js');
 let bytes;try{bytes=write(image.bytes,data)}catch{throw new LibraryError('Не удалось записать метаданные PNG: проверь исходный портрет',400)}
 if(bytes.length>12*1024*1024)throw new LibraryError('Лимит PNG-экспорта 12 MiB',413);
 return bytes;
}
