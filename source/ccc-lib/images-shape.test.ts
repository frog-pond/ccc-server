import assert from 'node:assert/strict'
import {test} from 'node:test'
import {imageUrl, isPublishedImage} from './images-shape.ts'

void test('isPublishedImage', () => {
	assert.ok(isPublishedImage('spaces', 'old-main.webp'))
	assert.ok(isPublishedImage('news-sources', 'stolaf.webp'))
	assert.ok(isPublishedImage('streaming', 'ksto-wordmark.webp'))

	// the rest of the Pages site is not ours to serve
	assert.ok(!isPublishedImage('', 'contact-info.webp'))
	assert.ok(!isPublishedImage('data', 'contact-info.webp'))
	// nothing but a plain WebP file name gets through
	assert.ok(!isPublishedImage('spaces', '..%2Fcontact-info.json'))
	assert.ok(!isPublishedImage('spaces', '../webcams.webp'))
	assert.ok(!isPublishedImage('spaces', 'old-main.jpg'))
	assert.ok(!isPublishedImage('spaces', 'Old-Main.webp'))
})

void test('imageUrl points at the Pages site under img/', () => {
	assert.equal(
		imageUrl('contacts', 'sarn.webp').href,
		'https://stolaf.dev/AAO-React-Native/img/contacts/sarn.webp',
	)
})
