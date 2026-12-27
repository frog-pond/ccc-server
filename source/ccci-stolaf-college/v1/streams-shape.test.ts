import assert from 'node:assert/strict'
import {test} from 'node:test'
import {listParams, pageLinks, searchParams} from './streams-shape.ts'

const NOW = new Date('2030-01-15T18:00:00Z')

const search = (query: string) =>
	searchParams(Object.fromEntries(new URLSearchParams(query).entries()), NOW)

/// What upstream is asked for a search that is not refused.
function asked(query: string) {
	let result = search(query)
	assert.ok('params' in result, result.error)
	return result.params
}

void test('a search by default looks at all archived streams, newest first, with no date limit', () => {
	assert.deepEqual(asked('query=choir'), {
		class: 'archived',
		sort: 'descending',
		squery: 'choir',
		count: 50,
		offset: 0,
	})
})

void test('a search takes a sort, a category, a count and an offset', () => {
	let params = asked('query=choir&sort=ascending&category=concerts&count=25&offset=50')
	assert.equal(params.sort, 'ascending')
	assert.equal(params.category, 'concerts')
	assert.equal(params.count, 25)
	assert.equal(params.offset, 50)
})

for (let [query, expected] of [
	['query=choir&class=all', 'descending'],
	['query=choir&class=upcoming', 'ascending'],
	['query=choir&class=upcoming&sort=descending', 'descending'],
] as const) {
	void test(`a search for ${query} sorts ${expected}`, () => {
		assert.equal(asked(query).sort, expected)
	})
}

void test('searching upcoming streams uses the same default window as listing them', () => {
	let params = asked('query=choir&class=upcoming')
	let listed = listParams('upcoming', {}, NOW)
	assert.equal(params.class, 'current')
	assert.equal(params.date_from, '2030-01-15')
	assert.equal(params.date_to, '2030-03-15')
	assert.equal(listed.date_from, params.date_from)
	assert.equal(listed.date_to, params.date_to)
})

for (let [name, query, from, to] of [
	['archived streams from a date', 'dateFrom=2020-01-01', '2020-01-01', undefined],
	['all streams', 'class=all', undefined, undefined],
	['all streams to a date', 'class=all&dateTo=2021-06-30', undefined, '2021-06-30'],
	[
		'upcoming streams in a range of its own',
		'class=upcoming&dateFrom=2031-01-01&dateTo=2031-02-01',
		'2031-01-01',
		'2031-02-01',
	],
	[
		'upcoming streams from past the default end, which looks on from there',
		'class=upcoming&dateFrom=2999-01-01',
		'2999-01-01',
		'2999-03-01',
	],
	[
		'upcoming streams to a date before today, which looks back to it',
		'class=upcoming&dateTo=2020-01-01',
		'2020-01-01',
		'2020-01-01',
	],
	[
		'upcoming streams from a date the default end already suits',
		'class=upcoming&dateFrom=2020-01-01',
		'2020-01-01',
		'2030-03-15',
	],
] as const) {
	void test(`the dates asked for ${name}`, () => {
		let params = asked(`query=choir&${query}`)
		assert.equal(params.date_from, from)
		assert.equal(params.date_to, to)
	})
}

for (let query of [
	'',
	'query=',
	'query=%20%20',
	'query=choir&class=bogus',
	'query=choir&sort=sideways',
	'query=choir&category=',
	'query=choir&dateFrom=yesterday',
	'query=choir&dateFrom=2021-01-01&dateTo=2020-01-01',
	'query=choir&count=0',
	'query=choir&count=201',
	'query=choir&count=%20',
	'query=choir&count=050',
	'query=choir&count=1e2',
	// a blank offset was once read as 0
	'query=choir&offset=',
	'query=choir&offset=-1',
]) {
	void test(`a search for "${query}" is refused`, () => {
		assert.ok('error' in search(query))
	})
}

/// The links on a page of `available` results: each one's offset and count, by rel.
function links(querystring: string, count: number, offset: number, available: number) {
	let header = pageLinks({path: '/streams/search', querystring, count, offset, available})
	let found: Record<string, [offset: string | null, count: string | null]> = {}
	for (let part of header?.split(', ') ?? []) {
		let match = /^<([^>]+)>; rel="(\w+)"$/.exec(part)
		assert.ok(match, `not a link: ${part}`)
		let {searchParams: params} = new URL(match[1] ?? '', 'http://example.com')
		found[match[2] ?? ''] = [params.get('offset'), params.get('count')]
	}
	return found
}

for (let [name, [count, offset, available], expected] of [
	['the first', [50, 0, 231], {next: ['50', '50'], last: ['200', '50']}],
	[
		'a middle',
		[50, 100, 231],
		{first: ['0', '50'], prev: ['50', '50'], next: ['150', '50'], last: ['200', '50']},
	],
	['the last', [50, 200, 231], {first: ['0', '50'], prev: ['150', '50']}],
	['the only', [50, 0, 12], {}],
	['an empty', [50, 0, 0], {}],
	['an exactly full last', [50, 50, 100], {first: ['0', '50'], prev: ['0', '50']}],
	// back to the last page, not past it
	['a past-the-end', [50, 1000, 231], {first: ['0', '50'], prev: ['200', '50']}],
	// next steps from its own offset and still reaches last; prev is only the
	// ten before it, so nothing is on two pages
	[
		'an off-step',
		[50, 10, 231],
		{first: ['0', '50'], prev: ['0', '10'], next: ['60', '50'], last: ['210', '50']},
	],
] as const) {
	void test(`the links of ${name} page`, () => {
		assert.deepEqual(links('query=choir', count, offset, available), expected)
	})
}

void test('links keep the request’s query string as it was sent, changing only the page', () => {
	let header = pageLinks({
		path: '/streams/search',
		querystring: 'query=choir%20mass&category=chapel&count=50&offset=50',
		count: 50,
		offset: 50,
		available: 231,
	})
	assert.match(
		header ?? '',
		/<\/streams\/search\?query=choir%20mass&category=chapel&count=50&offset=100>; rel="next"/,
	)
})
