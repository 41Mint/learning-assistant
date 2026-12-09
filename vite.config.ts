import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { readAssistantModelSettings } from './server/assistantModel.ts'
import { logReviewPlugin } from './server/logReview.ts'

export default defineConfig(({ mode }) => {
  if (mode === 'pages') return { base: '/mintry/', plugins: [react()] }

  const env = loadEnv(mode, process.cwd(), ['DEEPSEEK_', 'ASSISTANT_'])
  return {
    plugins: [react(), logReviewPlugin(readAssistantModelSettings(env))],
  }
})
