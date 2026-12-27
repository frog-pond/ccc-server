import {readFileSync, writeFileSync} from 'node:fs'
import {selfHostConfig} from './config.ts'

/// Writes the config the image serves: node build-config.ts <wrangler.jsonc> <output>
let [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('usage: build-config.ts <wrangler.jsonc> <output>')

writeFileSync(
	output,
	`${JSON.stringify(selfHostConfig(readFileSync(input, 'utf8')), null, '\t')}\n`,
)
