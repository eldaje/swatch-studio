import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
export default defineConfig(({mode})=>mode==='offline'?{publicDir:false,plugins:[viteSingleFile()],build:{outDir:'dist-offline'}}:{})
