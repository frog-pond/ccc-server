/**
 * The folders of the app repo's `images/` that its `bundle-data` task publishes
 * under `img/` on GitHub Pages. Anything else is refused before it reaches
 * Pages, so this route cannot be used to fetch the rest of the site.
 */
export const IMAGE_GROUPS = new Set(['contacts', 'news-sources', 'spaces', 'streaming', 'webcams'])

/** A published file name: lowercase words joined by hyphens, as WebP. */
const IMAGE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/u

export function isPublishedImage(group: string, name: string): boolean {
	return IMAGE_GROUPS.has(group) && IMAGE_NAME.test(name)
}

/**
 * Both campuses are served the All About Olaf site's images, not their own
 * site's.
 */
export const imageUrl = (group: string, name: string): URL =>
	new URL(`https://stolaf.dev/AAO-React-Native/img/${group}/${name}`)
