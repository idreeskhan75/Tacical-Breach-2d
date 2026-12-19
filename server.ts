/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface BotTacticsRequestBody {
  wave: number;
  sector: 'SECTOR_A' | 'SECTOR_B';
  difficulty: 'RECRUIT' | 'VETERAN' | 'SPEC_OPS';
  playerHealthPct: number;
  playerArmorPct: number;
  playerCrouching: boolean;
  playerWeapon: string;
  playerElevation: 'HIGH' | 'MID' | 'LOW';
  aliveBots: number;
  botArchetypes: string[];
  kills: number;
}

const DOCTRINES = [
  'AGGRESSIVE_BREACH',
  'PINCER_FLANK',
  'SUPPRESS_AND_HOLD',
  'COUNTER_SNIPER',
  'DEFENSIVE_PHALANX'
] as const;

const PRIORITY_BEHAVIORS = [
  'FLUSH_CROUCH',
  'PRESSURE_LOW_HP',
  'SUPPRESS_ELEVATION',
  'STANDARD'
] as const;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/bot-tactics', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.'
      });
      return;
    }

    const body = req.body as Partial<BotTacticsRequestBody> | undefined;
    if (!body || typeof body.wave !== 'number' || typeof body.aliveBots !== 'number') {
      res.status(400).json({ error: 'Invalid tactical telemetry payload.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 12000,
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const prompt = [
        `Analyze the live combat state and issue a tactical squad directive for the hostile bots.`,
        `Wave: ${body.wave} | Sector: ${body.sector || 'SECTOR_A'} | Difficulty: ${body.difficulty || 'RECRUIT'}`,
        `Operative Health: ${Math.round(body.playerHealthPct ?? 100)}% | Armor: ${Math.round(body.playerArmorPct ?? 100)}%`,
        `Operative Stance: ${body.playerCrouching ? 'CROUCHING_STEALTH' : 'STANDING_MOBILE'} | Elevation: ${body.playerElevation || 'MID'}`,
        `Operative Weapon: ${body.playerWeapon || 'M4A1'} | Operative Kills: ${body.kills ?? 0}`,
        `Active Squad (${body.aliveBots} bots): ${(body.botArchetypes || []).slice(0, 10).join(', ') || 'RIFLEMAN'}`,
        `Note on difficulty: If RECRUIT, keep aggression modest (0.7-0.95) and favor readable cover/flank coordination so new players have fun tactical fights. Scale smarter counter-play on VETERAN/SPEC_OPS.`,
        `Rules: preferredEngagementRange must stay between 280 and 450 pixels.`
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          systemInstruction:
            'You are the Tactical AI Squad Commander directing hostile military bots in a 2D tactical shooter. Output concise, valid JSON tactical parameters and a crisp 1-line military radio intercept.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              doctrine: {
                type: Type.STRING,
                enum: [...DOCTRINES]
              },
              flankPriority: {
                type: Type.NUMBER,
                description: 'Float 0.0 to 1.0 controlling how many riflemen take flanking lanes'
              },
              coverDiscipline: {
                type: Type.NUMBER,
                description: 'Float 0.0 to 1.0 controlling barrier crouching and covering fire'
              },
              aggression: {
                type: Type.NUMBER,
                description: 'Float 0.65 to 1.3 controlling push speed and burst cadence'
              },
              preferredEngagementRange: {
                type: Type.NUMBER,
                description: 'Integer 280 to 450 pixels for preferred combat spacing'
              },
              priorityTargetBehavior: {
                type: Type.STRING,
                enum: [...PRIORITY_BEHAVIORS]
              },
              radioCallout: {
                type: Type.STRING,
                description: 'Short enemy squad radio callout under 65 characters'
              },
              tacticalNote: {
                type: Type.STRING,
                description: 'Brief 1-sentence tactical summary under 80 characters'
              }
            },
            required: [
              'doctrine',
              'flankPriority',
              'coverDiscipline',
              'aggression',
              'preferredEngagementRange',
              'priorityTargetBehavior',
              'radioCallout',
              'tacticalNote'
            ]
          }
        }
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Empty tactical response from Gemini.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const clamp = (val: unknown, min: number, max: number, fallback: number) =>
        typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

      const sanitized = {
        doctrine: DOCTRINES.includes(parsed.doctrine) ? parsed.doctrine : 'SUPPRESS_AND_HOLD',
        flankPriority: clamp(parsed.flankPriority, 0, 1, 0.5),
        coverDiscipline: clamp(parsed.coverDiscipline, 0, 1, 0.6),
        aggression: clamp(parsed.aggression, 0.65, 1.3, 0.9),
        preferredEngagementRange: Math.round(clamp(parsed.preferredEngagementRange, 280, 450, 380)),
        priorityTargetBehavior: PRIORITY_BEHAVIORS.includes(parsed.priorityTargetBehavior)
          ? parsed.priorityTargetBehavior
          : 'STANDARD',
        radioCallout: String(parsed.radioCallout || 'HOLD SECTORS AND WATCH FLANKS').slice(0, 72),
        tacticalNote: String(parsed.tacticalNote || 'Squad adjusting cover and flank angles').slice(0, 90),
        updatedAt: Date.now()
      };

      res.json(sanitized);
    } catch (err: any) {
      let message = err?.message || 'Gemini tactical AI request failed.';
      try {
        const parsedErr = JSON.parse(message);
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // keep original string
      }
      const status = typeof err?.status === 'number' ? err.status : 500;
      console.error('[Bot Tactical AI Error]', message);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
      })
    );

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tactical Shooter server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
