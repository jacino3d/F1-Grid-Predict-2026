import {createJolpicaProvider} from '../src/providers/jolpica.mjs';
import {createHttpClient} from '../src/sync.mjs';
const year=Number(process.argv[2]);
const client=createHttpClient();
const provider=createJolpicaProvider(client.getJson);
console.log(JSON.stringify({dryRun:true,calendar:await provider.calendar(year),health:client.health()},null,2));
