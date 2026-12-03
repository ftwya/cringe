import {runtime} from '../src/server/runtime.mjs';
import {preparePresentation} from './prepare-presentation.mjs';
if(runtime().mode!=='presentation')throw Error('This command requires APP_MODE=presentation');
preparePresentation();
await import('./dev.mjs');
