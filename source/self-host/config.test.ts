import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SECRETS, selfHostConfig} from './config.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

void test('the real wrangler.jsonc keeps its Durable Objects and loses what only Cloudflare reads', () => {
	let config = selfHostConfig(read('../../wrangler.jsonc'))
	assert.deepEqual(Object.keys(config).sort(), [
		'compatibility_date',
		'compatibility_flags',
		'durable_objects',
		'main',
		'migrations',
		'name',
		'no_bundle',
		'secrets',
	])
	assert.equal(config['main'], 'worker.js')
	let {bindings} = config['durable_objects'] as {bindings: {name: string}[]}
	assert.deepEqual(
		bindings.map(({name}) => name),
		['SOURCE', 'STUDENT_WORK', 'STUDENT_ORGS', 'ARCHIVE'],
	)
})

void test('a field it does not know is an error naming the field', () => {
	assert.throws(() => selfHostConfig('{"name": "x", "kv_namespaces": []}'), /kv_namespaces/)
})

void test('a file that does not parse is an error', () => {
	assert.throws(() => selfHostConfig('{"name": '), /could not be read/)
})

// ARCHIVE_BACKFILL and PAGES_ORIGIN_OVERRIDE are for tests and `mise run dev`.
void test('every secret the Worker declares is passed on', () => {
	let declared = [...read('../../workers/src/env.d.ts').matchAll(/^\t([A-Z_]+)\?: string$/gmu)]
		.map(([, name]) => name ?? '')
		.filter((name) => name !== 'ARCHIVE_BACKFILL' && name !== 'PAGES_ORIGIN_OVERRIDE')
	assert.deepEqual(declared.sort(), SECRETS.toSorted())
})

void test('start.sh gives every secret a value', () => {
	let script = read('./start.sh')
	for (let name of SECRETS) assert.ok(script.includes(`export ${name}="\${${name}-}"`), name)
})
