/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * A value `json_encode()` refuses in PHP — the role of `JsonException`. The message is the one of PHP.
 */
export class JsonError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'JsonError';
    }
}
