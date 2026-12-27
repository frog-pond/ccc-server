import {test} from 'node:test'
import {extractBamco} from './extract-bamco.ts'
import {cafeFrom, menuFrom} from './shape.ts'
import {CafeInfoResponseSchema, CafeMenuResponseSchema} from './types.ts'
import {BamcoPageContentsSchema} from './types-bonapp.ts'

const STAV = 'https://stolaf.cafebonappetit.com/cafe/stav-hall/'

/// The one test that reads BonApp itself, so that CI notices when its pages
/// change shape. Every other test reads a page saved from it.
void test('BonApp’s own page still reads as a menu and a café', {timeout: 15_000}, async (t) => {
	let response = await fetch(STAV, {signal: t.signal})
	t.assert.equal(response.status, 200)
	let page = BamcoPageContentsSchema.parse(extractBamco(await response.text())) ?? null

	t.assert.doesNotThrow(() => CafeMenuResponseSchema.parse(menuFrom(page, '2026-09-22')))
	t.assert.doesNotThrow(() => CafeInfoResponseSchema.parse(cafeFrom(page, '2026-09-22')))
})
