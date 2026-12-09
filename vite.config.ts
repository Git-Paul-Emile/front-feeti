
  import { defineConfig } from 'vite';
  import react from '@vitejs/plugin-react-swc';
  import { VitePWA } from 'vite-plugin-pwa';
  import path from 'path';
  import { webcrypto } from 'crypto';

  // Polyfill required by serialize-javascript (workbox dep) in some Node 18 CJS contexts
  if (typeof (globalThis as any).crypto === 'undefined') {
    (globalThis as any).crypto = webcrypto;
  }

  const FRONTEND_PORT = 3000;

  export default defineConfig(() => ({
    plugins: [
      react(),
      // Le sitemap n'est plus généré au build : un fichier statique masquerait /sitemap.xml,
      // servi par le back (liste à jour des événements) via la réécriture de vercel.json.
      // Le plugin générait aussi un robots.txt qui écrasait public/robots.txt.
      VitePWA({
        strategies: 'injectManifest', // Vite compile le SW, pas workbox-build (évite bug serialize-javascript)
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'prompt',
        injectRegister: 'auto',
        includeAssets: ['icons/*.png', 'offline.html'],

        manifest: {
          name: 'Fééti — Billetterie & Streaming',
          short_name: 'Fééti',
          description: 'Achetez vos billets, accédez aux lives et replays d\'événements avec Fééti.',
          theme_color: '#811AEC',
          background_color: '#0f0f1a',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone'],
          start_url: '/',
          scope: '/',
          lang: 'fr',
          orientation: 'portrait-primary',
          categories: ['entertainment', 'lifestyle'],
          icons: [
            { src: '/icons/icon-72.png',  sizes: '72x72',   type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-96.png',  sizes: '96x96',   type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-128.png', sizes: '128x128', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-144.png', sizes: '144x144', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-152.png', sizes: '152x152', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-180.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            // Entrée maskable séparée — icône adaptative Android (fond plein dans la zone de sécurité)
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            {
              name: 'Événements',
              short_name: 'Events',
              url: '/events',
              icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }],
            },
            {
              name: 'Live',
              short_name: 'Live',
              url: '/live',
              icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }],
            },
            {
              name: 'Mes billets',
              short_name: 'Billets',
              url: '/dashboard/tickets',
              icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }],
            },
          ],
          screenshots: [],
        },

        injectManifest: {
          // Précache tous les assets buildés
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          // Ne pas précacher les assets trop lourds (> 2 MB)
          maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        },

        devOptions: {
          // SW désactivé en dev : évite de servir des données ou modules périmés
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      alias: {
        'vaul@1.1.2': 'vaul',
        'sonner@2.0.3': 'sonner',
        'recharts@2.15.2': 'recharts',
        'react-resizable-panels@2.1.7': 'react-resizable-panels',
        'react-hook-form@7.55.0': 'react-hook-form',
        'react-day-picker@8.10.1': 'react-day-picker',
        'next-themes@0.4.6': 'next-themes',
        'lucide-react@0.487.0': 'lucide-react',
        'input-otp@1.4.2': 'input-otp',
        'figma:asset/ff252f1094e5c791473a90e1e329c64df201cfe0.png': path.resolve(__dirname, './src/assets/ff252f1094e5c791473a90e1e329c64df201cfe0.png'),
        'figma:asset/f40f6ee4358ef1906247ba6b8ed47d57619337b1.png': path.resolve(__dirname, './src/assets/f40f6ee4358ef1906247ba6b8ed47d57619337b1.png'),
        'figma:asset/f3274229ec54609ce8242bd3168cea0902f3a40f.png': path.resolve(__dirname, './src/assets/f3274229ec54609ce8242bd3168cea0902f3a40f.png'),
        'figma:asset/f223555fb04d576a7a9ff4191817d63db7d110a8.png': path.resolve(__dirname, './src/assets/f223555fb04d576a7a9ff4191817d63db7d110a8.png'),
        'figma:asset/ecdcdfb738ab87207140eebbdf979563289c777e.png': path.resolve(__dirname, './src/assets/ecdcdfb738ab87207140eebbdf979563289c777e.png'),
        'figma:asset/e96614b65f7e58769d2031b40b9b6a38d0f202d9.png': path.resolve(__dirname, './src/assets/e96614b65f7e58769d2031b40b9b6a38d0f222d9.png'),
        'figma:asset/e96614b65f7e58769d2031b40b9b6a38d0f222d9.png': path.resolve(__dirname, './src/assets/e96614b65f7e58769d2031b40b9b6a38d0f222d9.png'),
        'figma:asset/d364f6cec0d06c49d6f4152f5507453e66032922.png': path.resolve(__dirname, './src/assets/d364f6cec0d06c49d6f4152f5507453e66032922.png'),
        'figma:asset/c4669ce83c7f985ad0438c0f91e33ad2940e8dfb.png': path.resolve(__dirname, './src/assets/c4669ce83c7f985ad0438c0f91e33ad2940e8dfb.png'),
        'figma:asset/bb8c9042cb85fe18dc8a8c42df2368bfe203b132.png': path.resolve(__dirname, './src/assets/bb8c9042cb85fe18dc8a8c42df2368bfe203b132.png'),
        'figma:asset/bac87bbeb04523690f478444643a023cb3915df9.png': path.resolve(__dirname, './src/assets/bac87bbeb04523690f478444643a023cb3915df9.png'),
        'figma:asset/b9c99a545f3aff80f09844eb80ecc5a230754c85.png': path.resolve(__dirname, './src/assets/b9c99a545f3aff80f09844eb80ecc5a230754c85.png'),
        'figma:asset/a78d12acd8013335a708b1d3299fa67dea821c2f.png': path.resolve(__dirname, './src/assets/a78d12acd8013335a708b1d3299fa67dea821c2f.png'),
        'figma:asset/a4b946f238adec33a9c05d3a1c7f41fe4d8b1eb0.png': path.resolve(__dirname, './src/assets/a4b946f238adec33a9c05d3a1c7f41fe4d8b1eb0.png'),
        'figma:asset/9ed60bed7d5d793e15349c6143e3ed7ca24b41c3.png': path.resolve(__dirname, './src/assets/9ed60bed7d5d793e15349c6143e3ed7ca24b41c3.png'),
        'figma:asset/9defa6ad18339ff5c8de749bed4a0c65c528d090.png': path.resolve(__dirname, './src/assets/9defa6ad18339ff5c8de749bed4a0c65c528d090.png'),
        'figma:asset/9642a472e265d7dba7788f22c0c3a3264707bf05.png': path.resolve(__dirname, './src/assets/9642a472e265d7dba7788f22c0c3a3264707bf05.png'),
        'figma:asset/9410e591510d407fcfa1f04d765e07a76a3c14d8.png': path.resolve(__dirname, './src/assets/9410e591510d407fcfa1f04d765e07a76a3c14d8.png'),
        'figma:asset/9389257a4ecca2067419f928c95ebd912fdb4108.png': path.resolve(__dirname, './src/assets/9389257a4ecca2067419f928c95ebd912fdb4108.png'),
        'figma:asset/882a53f0ca7adf2a39dc045a5a15da83b4cbdcfd.png': path.resolve(__dirname, './src/assets/882a53f0ca7adf2a39dc045a5a15da83b4cbdcfd.png'),
        'figma:asset/81b9770ae22a3cd1d4976ab8cf10857f815f9607.png': path.resolve(__dirname, './src/assets/81b9770ae22a3cd1d4976ab8cf10857f815f9607.png'),
        'figma:asset/6fa9b35a08f144b404f6a0104c5df2511ebab230.png': path.resolve(__dirname, './src/assets/6fa9b35a08f144b404f6a0104c5df2511ebab230.png'),
        'figma:asset/6ac6422f14dd5b2704180c9e632edff571b31ab4.png': path.resolve(__dirname, './src/assets/6ac6422f14dd5b2704180c9e632edff571b31ab4.png'),
        'figma:asset/5f7efc2bec2516e3f721950b7abfee5b1a958cf6.png': path.resolve(__dirname, './src/assets/5f7efc2bec2516e3f721950b7abfee5b1a958cf6.png'),
        'figma:asset/58dada16c4000cc3f3fd2c29ee72ce18c575175b.png': path.resolve(__dirname, './src/assets/58dada16c4000cc3f3fd2c29ee72ce18c575175b.png'),
        'figma:asset/58393595894a4f0b03a3b163e7d7dfec5c5e7d0c.png': path.resolve(__dirname, './src/assets/58393595894a4f0b03a3b163e7d7dfec5c5e7d0c.png'),
        'figma:asset/53e208c6c8dd2188e71c7333042adddb5c4ca85a.png': path.resolve(__dirname, './src/assets/53e208c6c8dd2188e71c7333042adddb5c4ca85a.png'),
        'figma:asset/528bfc18f8197ebd8913b59d0f89e3c0d1bd98e1.png': path.resolve(__dirname, './src/assets/528bfc18f8197ebd8913b59d0f89e3c0d1bd98e1.png'),
        'figma:asset/4d118dfbcee18414a275890c002cbd4fea5cc845.png': path.resolve(__dirname, './src/assets/4d118dfbcee18414a275890c002cbd4fea5cc845.png'),
        'figma:asset/4b0dd5157475136ded53618b9fe070e2f727eb27.png': path.resolve(__dirname, './src/assets/4b0dd5157475136ded53618b9fe070e2f727eb27.png'),
        'figma:asset/47368c11bd99f1ab52c8dc8d94191b9544b45e85.png': path.resolve(__dirname, './src/assets/47368c11bd99f1ab52c8dc8d94191b9544b45e85.png'),
        'figma:asset/462644d8771854825d8aefd8653d007832def0fa.png': path.resolve(__dirname, './src/assets/462644d8771854825d8aefd8653d007832def0fa.png'),
        'figma:asset/4162ebc798a8b173720f87de7478d94281022f64.png': path.resolve(__dirname, './src/assets/4162ebc798a8b173720f87de7478d94281022f64.png'),
        'figma:asset/40344a755fd03b1221f95909367ae2dfe7fdd3a2.png': path.resolve(__dirname, './src/assets/40344a755fd03b1221f95909367ae2dfe7fdd3a2.png'),
        'figma:asset/3a047c0caf5122fb450be10d8e36fbed03f5e23d.png': path.resolve(__dirname, './src/assets/3a047c0caf5122fb450be10d8e36fbed03f5e23d.png'),
        'figma:asset/369dbb8a3ddecc745ce7702a189fd9ff5e97bc3d.png': path.resolve(__dirname, './src/assets/369dbb8a3ddecc745ce7702a189fd9ff5e97bc3d.png'),
        'figma:asset/35ef299a00891d1caa57ba3e8d0893fc99d1f243.png': path.resolve(__dirname, './src/assets/35ef299a00891d1caa57ba3e8d0893fc99d1f243.png'),
        'figma:asset/31a63f55d67c21dfc7dd601b567f5841965a32bb.png': path.resolve(__dirname, './src/assets/31a63f55d67c21dfc7dd601b567f5841965a32bb.png'),
        'figma:asset/1d6413ee0edfac7a8481407e20a99e7bdcc6bec5.png': path.resolve(__dirname, './src/assets/1d6413ee0edfac7a8481407e20a99e7bdcc6bec5.png'),
        'figma:asset/1c01af871b4aec1a5f99c8d43d12cb57caf4a34a.png': path.resolve(__dirname, './src/assets/1c01af871b4aec1a5f99c8d43d12cb57caf4a34a.png'),
        'figma:asset/1a63f359de314a186c5388b47085743166b481a0.png': path.resolve(__dirname, './src/assets/1a63f359de314a186c5388b47085743166b481a0.png'),
        'figma:asset/19536bec16c0d6075d4e7f275621f79f40795d59.png': path.resolve(__dirname, './src/assets/19536bec16c0d6075d4e7f275621f79f40795d59.png'),
        'figma:asset/0d23ccb8f22ce6b0632355075fe579927c44df21.png': path.resolve(__dirname, './src/assets/0d23ccb8f22ce6b0632355075fe579927c44df21.png'),
        'figma:asset/08c3adfaf682d943fd57263728b75106ff53584e.png': path.resolve(__dirname, './src/assets/08c3adfaf682d943fd57263728b75106ff53584e.png'),
        'figma:asset/062717b59242e68946200af0edeb40934d70e1f4.png': path.resolve(__dirname, './src/assets/062717b59242e68946200af0edeb40934d70e1f4.png'),
        'figma:asset/048763dcef3dac0c99bc05231149ecce12c9363a.png': path.resolve(__dirname, './src/assets/048763dcef3dac0c99bc05231149ecce12c9363a.png'),
        'embla-carousel-react@8.6.0': 'embla-carousel-react',
        'cmdk@1.1.1': 'cmdk',
        'class-variance-authority@0.7.1': 'class-variance-authority',
        '@radix-ui/react-tooltip@1.1.8': '@radix-ui/react-tooltip',
        '@radix-ui/react-toggle@1.1.2': '@radix-ui/react-toggle',
        '@radix-ui/react-toggle-group@1.1.2': '@radix-ui/react-toggle-group',
        '@radix-ui/react-tabs@1.1.3': '@radix-ui/react-tabs',
        '@radix-ui/react-switch@1.1.3': '@radix-ui/react-switch',
        '@radix-ui/react-slot@1.1.2': '@radix-ui/react-slot',
        '@radix-ui/react-slider@1.2.3': '@radix-ui/react-slider',
        '@radix-ui/react-separator@1.1.2': '@radix-ui/react-separator',
        '@radix-ui/react-select@2.1.6': '@radix-ui/react-select',
        '@radix-ui/react-scroll-area@1.2.3': '@radix-ui/react-scroll-area',
        '@radix-ui/react-radio-group@1.2.3': '@radix-ui/react-radio-group',
        '@radix-ui/react-progress@1.1.2': '@radix-ui/react-progress',
        '@radix-ui/react-popover@1.1.6': '@radix-ui/react-popover',
        '@radix-ui/react-navigation-menu@1.2.5': '@radix-ui/react-navigation-menu',
        '@radix-ui/react-menubar@1.1.6': '@radix-ui/react-menubar',
        '@radix-ui/react-label@2.1.2': '@radix-ui/react-label',
        '@radix-ui/react-hover-card@1.1.6': '@radix-ui/react-hover-card',
        '@radix-ui/react-dropdown-menu@2.1.6': '@radix-ui/react-dropdown-menu',
        '@radix-ui/react-dialog@1.1.6': '@radix-ui/react-dialog',
        '@radix-ui/react-context-menu@2.2.6': '@radix-ui/react-context-menu',
        '@radix-ui/react-collapsible@1.1.3': '@radix-ui/react-collapsible',
        '@radix-ui/react-checkbox@1.1.4': '@radix-ui/react-checkbox',
        '@radix-ui/react-avatar@1.1.3': '@radix-ui/react-avatar',
        '@radix-ui/react-aspect-ratio@1.1.2': '@radix-ui/react-aspect-ratio',
        '@radix-ui/react-alert-dialog@1.1.6': '@radix-ui/react-alert-dialog',
        '@radix-ui/react-accordion@1.2.3': '@radix-ui/react-accordion',
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'esnext',
      outDir: 'build',
      sourcemap: true,
    },
    server: {
      port: FRONTEND_PORT,
      strictPort: true,
      open: true,
    },
  }));
