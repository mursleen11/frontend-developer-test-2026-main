import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vite';

const apiPort = process.env.PORT ?? '7788';

export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: { alias: { '@': '/src' } },
	server: {
		port: 5173,
		proxy: {
			'/api': { target: `http://localhost:${apiPort}`, changeOrigin: true },
		},
	},
});
