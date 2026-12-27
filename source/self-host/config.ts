import ts from 'typescript'

/// The secrets the Worker reads, which are not in wrangler.jsonc. Every one is
/// optional to the Worker; start.sh gives an unset one an empty value, since
/// workerd will not start without a secret its config names.
export const SECRETS = [
	'GOOGLE_CALENDAR_API_KEY',
	'SENTRY_CLIENT_SECRET',
	'TELEGRAM_BOT_TOKEN',
	'TELEGRAM_CHAT_ID',
	'TELEGRAM_TOPIC_ID',
]

/// What workerd is given as it stands in wrangler.jsonc.
const KEPT = new Set([
	'name',
	'compatibility_date',
	'compatibility_flags',
	'durable_objects',
	'migrations',
])

/// What only Cloudflare acts on: `main` is replaced by the built bundle, and
/// `exports` only sets up Workers Cache, which workerd does not have.
const DROPPED = new Set(['main', 'exports', 'observability', 'previews'])

/// wrangler.jsonc as the config workerd serves the built Worker from. A field
/// this does not know is an error, so a binding added for Cloudflare cannot go
/// missing here unnoticed.
export function selfHostConfig(wranglerJsonc: string): Record<string, unknown> {
	let parsed: {config?: Record<string, unknown>; error?: ts.Diagnostic} =
		ts.parseConfigFileTextToJson('wrangler.jsonc', wranglerJsonc)
	if (parsed.error || !parsed.config) {
		let message = parsed.error?.messageText ?? 'it is empty'
		throw new Error(
			`wrangler.jsonc could not be read: ${ts.flattenDiagnosticMessageText(message, '\n')}`,
		)
	}

	let fields = Object.entries(parsed.config)
	let unknown = fields.map(([field]) => field).filter((f) => !KEPT.has(f) && !DROPPED.has(f))
	if (unknown.length > 0) {
		throw new Error(
			`wrangler.jsonc has fields the self-hosted Worker does not handle: ${unknown.join(', ')}. ` +
				'Add each to KEPT or DROPPED in source/self-host/config.ts.',
		)
	}

	return {
		...Object.fromEntries(fields.filter(([field]) => KEPT.has(field))),
		main: 'worker.js',
		no_bundle: true,
		secrets: {required: SECRETS},
	}
}
