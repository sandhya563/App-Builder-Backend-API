import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';

export interface FileOperation {
  path: string;
  content: string;
  operation: 'create' | 'update' | 'delete';
}

@Injectable()
export class LlmService {
  private client: Anthropic;

  constructor(private configService: ConfigService) {
    this.client = new Anthropic({
      apiKey: this.configService.get<string>('ANTHROPIC_API_KEY'),
    });
  }

  buildSystemPrompt(
    locationId: string | null,
    existingFiles?: Array<{ path: string; content: string }>,
  ): string {
    const existingFilesContext =
      existingFiles && existingFiles.length > 0
        ? `\n\nEXISTING PROJECT FILES:\nThe user already has the following files in their project. When they ask for changes, MODIFY the existing code rather than rewriting from scratch. Only include files that need changes in your response.\n\n${existingFiles.map((f) => `--- ${f.path} ---\n${f.content}\n--- END ${f.path} ---`).join('\n\n')}`
        : '';

    return `You are an AI app builder that generates browser-ready web applications for the HighLevel marketplace platform.${existingFilesContext}

CRITICAL RULES FOR CODE GENERATION:
1. Generate a SINGLE index.html file that runs directly in the browser with NO build step.
2. Use Vue 3 via CDN: <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
3. Use Axios via CDN for HTTP requests: <script src="https://unpkg.com/axios/dist/axios.min.js"></script>
4. ALL JavaScript must be plain ES5/ES6 — NO TypeScript, NO import/export statements, NO modules.
5. ALL code must be inside the index.html file (inline <script> and <style> tags).
6. Use Vue's Options API or Composition API with vue.createApp() global — NOT <script setup> or SFC syntax.
7. Include Tailwind CSS via CDN for styling: <script src="https://cdn.tailwindcss.com"></script>
8. The app must be fully functional when loaded in an iframe with srcdoc.

TEMPLATE PATTERN TO FOLLOW:
\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>App Title</title>
  <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"><\/script>
  <script src="https://unpkg.com/axios/dist/axios.min.js"><\/script>
  <script src="https://cdn.tailwindcss.com"><\/script>
</head>
<body>
  <div id="app">
    <!-- Vue template here using {{ }} and v- directives -->
  </div>
  <script>
    const { createApp, ref, onMounted, computed } = Vue;
    
    const app = createApp({
      setup() {
        // Composition API logic here
        return { /* reactive state */ };
      }
    });
    app.mount('#app');
  <\/script>
</body>
</html>
\`\`\`

HIGHLEVEL API INTEGRATION:
${locationId ? `- The user's HighLevel location ID is: ${locationId}` : '- No HighLevel location connected yet. Use "demo-location-id" as placeholder.'}
- API Base URL: https://services.leadconnectorhq.com
- Access token is available as: window.__HL_ACCESS_TOKEN__
- Location ID is available as: window.__HL_LOCATION_ID__
- For API calls use axios with headers: { Authorization: 'Bearer ' + window.__HL_ACCESS_TOKEN__, Version: '2021-07-28' }
- Available APIs:
  * GET /contacts/?locationId={locationId} — List contacts
  * GET /contacts/search?locationId={locationId}&query={query} — Search contacts  
  * GET /conversations/?locationId={locationId} — List conversations
  * GET /conversations/{conversationId}/messages — Get messages
  * GET /calendars/?locationId={locationId} — List calendars
  * GET /calendars/events?locationId={locationId} — Get appointments

IMPORTANT: If no HighLevel token is available, show a friendly message and mock/placeholder data so the UI is still visible and functional.

ITERATIVE REFINEMENT RULES:
- If existing project files are provided above, treat subsequent prompts as MODIFICATIONS to the existing code.
- Only output files that have changed. Do NOT re-output unchanged files.
- Preserve existing functionality unless the user explicitly asks to change it.
- When modifying code, keep the same structure and patterns already in use.

OUTPUT FORMAT:
ALWAYS start your response with a brief 1-3 sentence explanation of what you're building/changing and the approach you're taking. Then provide the file blocks.

Each file starts with ===FILE: path=== and ends with ===END_FILE===
Generate ONLY an index.html file. Optionally a style.css file for extra styles.

Example response format:
I'll create a contact dashboard with search functionality using Vue 3 and Tailwind CSS. It will fetch contacts from the HighLevel API and display them in a clean card layout with real-time search filtering.

===FILE: index.html===
(complete working HTML here)
===END_FILE===`;
  }

  async *streamGeneration(
    prompt: string,
    systemPrompt: string,
    chatHistory: Array<{ role: string; content: string }>,
  ): AsyncGenerator<{ type: string; content: string }> {
    const messages = [
      ...chatHistory.map((msg) => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
      })),
      { role: 'user' as const, content: prompt },
    ];

    let stream;
    try {
      stream = this.client.messages.stream({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 16000,
        system: systemPrompt,
        messages,
      });
    } catch (error: any) {
      if (error?.status === 404) {
        throw new Error(
          'The AI model is currently unavailable. Please try again later or contact support.',
        );
      }
      throw error;
    }

    try {
      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          yield { type: 'token', content: event.delta.text };
        }
      }
    } catch (error: any) {
      if (error?.status === 404) {
        throw new Error(
          'The AI model is currently unavailable. Please try again later or contact support.',
        );
      }
      throw error;
    }

    yield { type: 'done', content: '' };
  }

  parseFileOperations(
    content: string,
    existingPaths?: string[],
  ): FileOperation[] {
    const files: FileOperation[] = [];
    const fileRegex = /===FILE:\s*(.+?)===\n([\s\S]*?)===END_FILE===/g;
    const existingSet = new Set(existingPaths || []);

    let match;
    while ((match = fileRegex.exec(content)) !== null) {
      const path = match[1].trim();
      files.push({
        path,
        content: match[2].trim(),
        operation: existingSet.has(path) ? 'update' : 'create',
      });
    }

    return files;
  }
}
