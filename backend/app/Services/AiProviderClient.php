<?php

namespace App\Services;

use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;

class AiProviderClient
{
    public function resolveProvider(): ?string
    {
        $preferred = strtolower((string) config('services.ai.provider'));
        $geminiKey = config('services.gemini.api_key');
        $groqKey = config('services.groq.api_key');

        if ($preferred === 'gemini') {
            return filled($geminiKey) ? 'gemini' : null;
        }

        if ($preferred === 'groq') {
            return filled($groqKey) ? 'groq' : null;
        }

        if (filled($geminiKey)) {
            return 'gemini';
        }

        return filled($groqKey) ? 'groq' : null;
    }

    /**
     * @throws RequestException
     */
    public function requestPrompt(string $provider, string $systemInstruction, string $prompt): string
    {
        if ($provider === 'gemini') {
            return $this->callGemini($prompt);
        }

        return $this->callGroq($systemInstruction, [
            ['role' => 'user', 'content' => $prompt],
        ]);
    }

    /**
     * @param  array<int, array{role: string, content: string}>  $messages
     * @throws RequestException
     */
    public function requestChat(string $provider, string $systemPrompt, array $messages): string
    {
        if ($provider === 'gemini') {
            $conversationText = collect($messages)
                ->map(fn (array $m) => ($m['role'] === 'user' ? 'User' : 'Asisten') . ': ' . $m['content'])
                ->implode("\n");

            return $this->callGemini($systemPrompt . "\n\nPercakapan:\n" . $conversationText);
        }

        return $this->callGroq($systemPrompt, $messages);
    }

    public function decodeJsonPayload(string $rawText): ?array
    {
        $cleaned = trim($rawText);
        if (str_starts_with($cleaned, '```')) {
            $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $cleaned) ?? $cleaned;
        }

        $decoded = json_decode($cleaned, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @throws RequestException
     */
    private function callGemini(string $prompt): string
    {
        $apiKey = (string) config('services.gemini.api_key');
        $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

        $response = Http::timeout(20)
            ->acceptJson()
            ->post($url, [
                'contents' => [
                    [
                        'parts' => [
                            ['text' => $prompt],
                        ],
                    ],
                ],
                'generationConfig' => [
                    'temperature' => 0.3,
                    'responseMimeType' => 'application/json',
                ],
            ])
            ->throw();

        return (string) $response->json('candidates.0.content.parts.0.text', '');
    }

    /**
     * @param  array<int, array{role: string, content: string}>  $messages
     * @throws RequestException
     */
    private function callGroq(string $systemPrompt, array $messages): string
    {
        $apiKey = (string) config('services.groq.api_key');
        $model = (string) config('services.groq.model', 'llama-3.3-70b-versatile');

        $response = Http::withToken($apiKey)
            ->timeout(20)
            ->acceptJson()
            ->post('https://api.groq.com/openai/v1/chat/completions', [
                'model' => $model,
                'temperature' => 0.3,
                'response_format' => ['type' => 'json_object'],
                'messages' => array_merge(
                    [['role' => 'system', 'content' => $systemPrompt]],
                    $messages
                ),
            ])
            ->throw();

        return (string) $response->json('choices.0.message.content', '');
    }
}
