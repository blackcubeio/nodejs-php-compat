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

/**
 * A computation PHP refuses — its `ArithmeticError`. The message is the one of PHP.
 */
export class ArithmeticError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'ArithmeticError';
    }
}

/**
 * A division or a modulo by zero — the `DivisionByZeroError` of PHP. The message is the one of PHP.
 */
export class DivisionByZeroError extends ArithmeticError {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'DivisionByZeroError';
    }
}

/**
 * An argument a function of PHP refuses — its `ValueError`. The message is the one of PHP.
 */
export class ValueError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'ValueError';
    }
}
