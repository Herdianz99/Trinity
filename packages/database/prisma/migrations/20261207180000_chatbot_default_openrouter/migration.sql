-- Cambia el modelo por defecto del chatbot a Claude Haiku 5.5 via OpenRouter
-- y actualiza instalaciones que aun tenian el valor anterior de Anthropic directo.
ALTER TABLE "ChatbotConfig" ALTER COLUMN "model" SET DEFAULT 'anthropic/claude-haiku-5.5';
UPDATE "ChatbotConfig" SET "model" = 'anthropic/claude-haiku-5.5' WHERE "model" = 'claude-haiku-5-5';
