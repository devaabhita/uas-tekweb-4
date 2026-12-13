<?php

namespace App\Services;

use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Psr\Http\Message\StreamInterface;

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
            return $this->callGemini($systemInstruction, [
                [
                    'role' => 'user',
                    'parts' => [['text' => $prompt]],
                ],
            ]);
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
            return $this->callGemini($systemPrompt, $this->toGeminiContents($messages));
        }

        return $this->callGroq($systemPrompt, $messages);
    }

    /**
     * @param  array<int, array{role: string, content: string}>  $messages
     * @throws RequestException
     */
    public function streamChat(string $provider, string $systemPrompt, array $messages, callable $onReplyDelta): string
    {
        if ($provider === 'gemini') {
            return $this->streamGemini($systemPrompt, $this->toGeminiContents($messages), $onReplyDelta);
        }

        return $this->streamGroq($systemPrompt, $messages, $onReplyDelta);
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
     * @param  array<int, array{role: string, content: string}>  $messages
     * @return array<int, array{role: string, parts: array<int, array{text: string}>}>
     */
    private function toGeminiContents(array $messages): array
    {
        return collect($messages)
            ->map(fn (array $message) => [
                'role' => $message['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $message['content']]],
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array{role: string, parts: array<int, array{text: string}>}>  $contents
     * @throws RequestException
     */
    private function callGemini(string $systemInstruction, array $contents): string
    {
        $apiKey = (string) config('services.gemini.api_key');
        $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

        $response = Http::timeout(20)
            ->acceptJson()
            ->post($url, [
                'system_instruction' => [
                    'parts' => [['text' => $systemInstruction]],
                ],
                'contents' => $contents,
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

    /**
     * @param  array<int, array{role: string, parts: array<int, array{text: string}>}>  $contents
     * @throws RequestException
     */
    private function streamGemini(string $systemInstruction, array $contents, callable $onReplyDelta): string
    {
        $apiKey = (string) config('services.gemini.api_key');
        $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:streamGenerateContent?alt=sse&key={$apiKey}";

        $response = Http::timeout(45)
            ->withOptions(['stream' => true])
            ->accept('text/event-stream')
            ->post($url, [
                'system_instruction' => [
                    'parts' => [['text' => $systemInstruction]],
                ],
                'contents' => $contents,
                'generationConfig' => [
                    'temperature' => 0.3,
                    'responseMimeType' => 'application/json',
                ],
            ])
            ->throw();

        return $this->consumeUpstreamSseStream(
            $response->toPsrResponse()->getBody(),
            fn (array $frame) => (string) data_get($frame, 'candidates.0.content.parts.0.text', ''),
            $onReplyDelta,
        );
    }

    /**
     * @param  array<int, array{role: string, content: string}>  $messages
     * @throws RequestException
     */
    private function streamGroq(string $systemPrompt, array $messages, callable $onReplyDelta): string
    {
        $apiKey = (string) config('services.groq.api_key');
        $model = (string) config('services.groq.model', 'llama-3.3-70b-versatile');

        $response = Http::withToken($apiKey)
            ->timeout(45)
            ->withOptions(['stream' => true])
            ->accept('text/event-stream')
            ->post('https://api.groq.com/openai/v1/chat/completions', [
                'model' => $model,
                'temperature' => 0.3,
                'stream' => true,
                'response_format' => ['type' => 'json_object'],
                'messages' => array_merge(
                    [['role' => 'system', 'content' => $systemPrompt]],
                    $messages
                ),
            ])
            ->throw();

        return $this->consumeUpstreamSseStream(
            $response->toPsrResponse()->getBody(),
            fn (array $frame) => (string) data_get($frame, 'choices.0.delta.content', ''),
            $onReplyDelta,
        );
    }

    private function consumeUpstreamSseStream(
        StreamInterface $body,
        callable $extractChunk,
        callable $onReplyDelta,
    ): string {
        $sseBuffer = '';
        $rawJsonBuffer = '';
        $cursor = 0;
        $started = false;
        $finished = false;
        $emittedAny = false;

        while (! $body->eof() && ! connection_aborted()) {
            $chunk = $body->read(1024);
            if ($chunk === '') {
                continue;
            }

            $sseBuffer .= str_replace("\r\n", "\n", $chunk);

            while (($lineEnd = strpos($sseBuffer, "\n")) !== false) {
                $line = trim(substr($sseBuffer, 0, $lineEnd));
                $sseBuffer = substr($sseBuffer, $lineEnd + 1);

                $textPart = $this->extractSseLineText($line, $extractChunk);
                if ($textPart === '') {
                    continue;
                }

                $rawJsonBuffer .= $textPart;
                $replyDelta = $this->extractIncrementalReplyField(
                    $rawJsonBuffer,
                    $cursor,
                    $started,
                    $finished,
                );

                if ($replyDelta !== '') {
                    $emittedAny = true;
                    $onReplyDelta($replyDelta);
                }
            }
        }

        $this->emitFallbackReplyIfNeeded($rawJsonBuffer, $emittedAny, $onReplyDelta);

        return $rawJsonBuffer;
    }

    private function extractSseLineText(string $line, callable $extractChunk): string
    {
        if ($line === '' || ! str_starts_with($line, 'data:')) {
            return '';
        }

        $payload = trim(substr($line, 5));
        if ($payload === '' || $payload === '[DONE]') {
            return '';
        }

        $frame = json_decode($payload, true);

        return is_array($frame) ? $extractChunk($frame) : '';
    }

    private function emitFallbackReplyIfNeeded(
        string $rawJsonBuffer,
        bool $emittedAny,
        callable $onReplyDelta,
    ): void {
        if ($emittedAny || connection_aborted()) {
            return;
        }

        $decoded = $this->decodeJsonPayload($rawJsonBuffer);
        if (is_array($decoded) && is_string($decoded['reply'] ?? null) && $decoded['reply'] !== '') {
            $onReplyDelta($decoded['reply']);
        }
    }

    private function extractIncrementalReplyField(
        string $buffer,
        int &$cursor,
        bool &$started,
        bool &$finished,
    ): string {
        if ($finished || ! $this->locateReplyFieldStart($buffer, $cursor, $started)) {
            return '';
        }

        $delta = '';
        $length = strlen($buffer);

        while ($cursor < $length) {
            $char = $buffer[$cursor];

            if ($char === '"') {
                $finished = true;
                $cursor++;
                break;
            }

            if ($char === '\\') {
                $decodedEscape = $this->decodeEscapedSequence($buffer, $cursor, $length);
                if ($decodedEscape === null) {
                    break;
                }
                $delta .= $decodedEscape;
                continue;
            }

            $delta .= $char;
            $cursor++;
        }

        return $delta;
    }

    private function locateReplyFieldStart(string $buffer, int &$cursor, bool &$started): bool
    {
        if ($started) {
            return true;
        }

        if (preg_match('/"reply"\s*:\s*"/', $buffer, $matches, PREG_OFFSET_CAPTURE) !== 1) {
            return false;
        }

        $started = true;
        $cursor = $matches[0][1] + strlen($matches[0][0]);

        return true;
    }

    private function decodeEscapedSequence(string $buffer, int &$cursor, int $length): ?string
    {
        if ($cursor + 1 >= $length) {
            return null;
        }

        $next = $buffer[$cursor + 1];
        if ($next === 'u') {
            if ($cursor + 5 >= $length) {
                return null;
            }

            $hex = substr($buffer, $cursor + 2, 4);
            $cursor += 6;

            return ctype_xdigit($hex)
                ? mb_convert_encoding(pack('H*', $hex), 'UTF-8', 'UTF-16BE')
                : '?';
        }

        $cursor += 2;

        return match ($next) {
            '"' => '"',
            '\\' => '\\',
            '/' => '/',
            'n' => "\n",
            'r' => "\r",
            't' => "\t",
            'b' => "\x08",
            'f' => "\f",
            default => $next,
        };
    }
}
