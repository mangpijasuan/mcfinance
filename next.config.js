/** @type {import('next').NextConfig} */
const nextConfig = {
	distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
	turbopack: { root: __dirname },
	// The Next.js dev badge sat over the sidebar's "Sign out" link. Errors
	// still show in development; production builds never include it.
	devIndicators: false,
	async headers() {
		// The browser is told to use HTTPS only (S-8), whichever proxy fronts the app
		// (Caddy sets the same header; Coolify's proxy does not). No "preload": that is
		// hard to undo and needs a deliberate decision. Production builds only.
		const hsts = process.env.NODE_ENV === 'production'
			? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
			: []
		return [
			{
				source: '/:path*',
				headers: [
					...hsts,
					{ key: 'X-Frame-Options', value: 'DENY' },
					{ key: 'X-Content-Type-Options', value: 'nosniff' },
					{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
					{ key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
				],
			},
		]
	},
}

module.exports = nextConfig
