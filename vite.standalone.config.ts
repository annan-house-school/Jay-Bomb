import {defineConfig} from 'vite';
import vinext from 'vinext';
import {cloudflare} from '@cloudflare/vite-plugin';
export default defineConfig({
  server:{host:'0.0.0.0',port:5173,allowedHosts:['.app.github.dev']},
  plugins:[vinext(),cloudflare({configPath:'wrangler.jsonc',viteEnvironment:{name:'rsc',childEnvironments:['ssr']},inspectorPort:false,persistState:{path:'.wrangler/state'}})],
});
