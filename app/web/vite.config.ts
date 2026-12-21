import react from '@vitejs/plugin-react';
import sitemap from 'vite-plugin-sitemap';
import { analyzer } from 'vite-bundle-analyzer';
import { defineConfig } from 'vite';

const plugins =
	process.env.NODE_ENV === 'production'
		? [react(), sitemap({
				hostname: 'https://synth.kitchen',
				outDir: 'build',
				generateRobotsTxt: false,
				dynamicRoutes: ['/about', '/impressum', '/datenschutz'],
			})]
		: [react(), analyzer()];

const apiOrigin = process.env.VITE_API_ORIGIN ?? 'http://localhost:3000';

const port = Number(process.env.VITE_PORT ?? 8080);

const proxy = {
	'/api': {
		target: apiOrigin,
		rewrite: (path: string) => path.replace(/^\/api/, ''),
	},
};

// https://vitejs.dev/config/
export default defineConfig({
	plugins,
	build: {
		outDir: 'build',
		rollupOptions: {
			output: {
				manualChunks: (id) => {
					const chunks = [
						'react-use',
						'modern-screenshot',
						'extendable-media-recorder-wav-encoder',
						'extendable-media-recorder',
						'webmidi',
						'standardized-audio-context',
					];
					for (const p of chunks) {
						if (id.includes(`node_modules/${p}/`)) return p;
					}
					if (id.includes('app/shared/build/')) return 'shared';
					return undefined;
				},
			},
		},
	},
	server: {
		watch: {
			usePolling: true,
		},
		strictPort: true,
		port,
		proxy,
	},
	preview: {
		host: true,
		strictPort: true,
		port,
		proxy,
	},
});
