// Silver Nexus: Starlight lifecycle adapter around the original SillyTavern event bus.
import {eventSource,event_types} from './silly-events.js';
export {eventSource,event_types};

// These names are deliberately separate from upstream hooks whose argument
// contracts permit prompt mutation or use SillyTavern-specific chat objects.
export const nexus_events=Object.freeze({
 PROMPT_PREPARED:'starlight:prompt-prepared',
 GENERATION_COMMITTED:'starlight:generation-committed',
 GENERATION_SETTLED:'starlight:generation-settled',
});

// Each generation owns its lifecycle; no global "current run" mutable state.
// Events are awaited in order, as in the upstream StreamingProcessor.
export function createGenerationLifecycle({story,revision,mode,model,stream,swipe},bus=eventSource){
 const base=Object.freeze({story,revision,mode,model,stream:stream!==false,swipe:swipe===true});
 let started=false,committed=false,settled=false;
 return {
  async start(){
   if(started||settled)return;
   started=true;
   await bus.emit(event_types.GENERATION_STARTED,mode,base,false);
  },
  async prepared(metadata){
   if(!started||settled)return;
   await bus.emit(nexus_events.PROMPT_PREPARED,Object.freeze({...base,...metadata}));
  },
  async token(text){
   if(!started||settled||!base.stream)return;
   await bus.emit(event_types.STREAM_TOKEN_RECEIVED,text);
  },
  async commit(saved){
   if(!started||settled||committed)return;
   committed=true;
   await bus.emit(nexus_events.GENERATION_COMMITTED,Object.freeze({...base,savedRevision:saved.revision,model:saved.model??base.model}));
  },
  async finish({stopped=false,adopted=false,savedRevision=null,messageCount=null}={}){
   if(!started||settled)return;
   settled=true;
   const outcome=committed?'committed':stopped?'stopped':'failed';
   const detail=Object.freeze({...base,outcome,adopted:adopted===true,savedRevision});
   if(stopped&&!committed)await bus.emit(event_types.GENERATION_STOPPED);
   // Upstream GENERATION_ENDED reports completion of the generation UI.
   await bus.emit(event_types.GENERATION_ENDED,messageCount);
   await bus.emit(nexus_events.GENERATION_SETTLED,detail);
  },
 };
}
