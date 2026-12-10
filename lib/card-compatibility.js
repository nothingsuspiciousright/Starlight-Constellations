import {TavernCardValidator} from '../vendor/sillytavern/src/validator/TavernCardValidator.js';
// Read-only adapter: upstream validation is advisory, not a storage migration.
export function cardCompatibility(payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload))return {version:null,compatible:false,field:'card'};
 const validator=new TavernCardValidator(payload),version=validator.validate();
 return {version:version||null,compatible:version!==false,field:version===false?validator.lastValidationError:null};
}
