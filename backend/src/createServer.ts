// src/createServer.ts
import Koa from 'koa';

import { getLogger } from './core/logging';
import { initializeData, shutdownData } from './data/index';
import installMiddlewares from './core/installMiddlewares';
import installRest from './REST';
import { summaryInterval } from './core/apiMonitoring';
import { startJubileumScheduler, stopJubileumScheduler } from './service/jubileumService';
import { stopShortLivedCacheSweep } from './core/shortLivedCache';
import { migrateArticleImages, mb } from './service/articleImageMigration';
import { corrigeerHerfst } from './service/herfstCorrecties';
import type {
  KoaApplication,
  ChessAppContext,
  ChessAppState,
} from './types/koa'; // 👈 1
import config from 'config';

// 👇 1
export interface Server {
  getApp(): KoaApplication;
  start(): Promise<void>;
  stop(): Promise<void>;
}

const PORT = config.get<number>('port');

// 👇 2
export default async function createServer(): Promise<Server> {
  const app = new Koa<ChessAppState, ChessAppContext>();

  installMiddlewares(app);
  await initializeData();
  installRest(app);

  return {
    getApp() {
      return app;
    },

    start() {
      return new Promise<void>((resolve) => {
        app.listen(PORT, () => {
          getLogger().info(`🚀 Server listening on http://localhost:${PORT}`);
          // Meld jubilarissen (25/50 jaar lid) aan admins bij het begin van het jaar
          startJubileumScheduler();
          // Oude base64-artikelfoto's naar Cloudinary verplaatsen. Draait op de achtergrond
          // en slaat alles over wat al gemigreerd is, dus na de eerste keer doet dit niets meer.
          if (config.get<string>('env') === 'production') {
            migrateArticleImages({ apply: true, log: (m) => getLogger().info(`[artikelfoto's] ${m}`) })
              .then((r) => {
                if (r.articles > 0) {
                  getLogger().info(`[artikelfoto's] Klaar: ${r.articles} artikels, ${r.images} foto's, ${mb(r.bytesBefore)} -> ${mb(r.bytesAfter)}`);
                }
              })
              .catch((error) => getLogger().error(`[artikelfoto's] Migratie mislukt: ${error}`));
            corrigeerHerfst((m) => getLogger().info(`[herfst] ${m}`))
              .catch((error) => getLogger().error(`[herfst] Correctie mislukt: ${error}`));
          }
          resolve();
        });
      });
    },

    async stop() {
      if (summaryInterval) clearInterval(summaryInterval);
      stopJubileumScheduler();
      stopShortLivedCacheSweep();
      app.removeAllListeners();
      await shutdownData();
      getLogger().info('Goodbye! 👋');
    },
  };
}