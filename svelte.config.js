import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// Static adapter so the showcase can deploy anywhere (the library itself
		// is published via @sveltejs/package, independent of this).
		adapter: adapter({ fallback: 'index.html' })
	}
};

export default config;
