import { EnvError } from './errors.ts'
import { makeExactValidator, makeStructuredValidator, makeValidator } from './makers.ts'

// Simplified adaptation of https://github.com/validatorjs/validator.js/blob/master/src/lib/isFQDN.js
const isFQDN = (input: string) => {
  if (!input.length || input.length > 253) return false
  const parts = input.split('.')
  for (let part: string, i = 0; i < parts.length; i++) {
    part = parts[i]
    if (part.length > 63) return false
    if (!/^[a-z\u00a1-\uffff0-9-]+$/i.test(part)) return false
    if (/[\uff01-\uff5e]/.test(part)) return false // disallow full-width chars
    if (part[0] === '-' || part[part.length - 1] === '-') return false
  }
  // The final label (TLD) must not be all numeric. Without this, invalid
  // IPv4 addresses such as "256.256.256.256" pass as domain names.
  if (/^[0-9]+$/.test(parts[parts.length - 1])) return false
  return true
}

// "best effort" regex-based IP address check
// If you want a more exhaustive check, create your own custom validator
const ipv4Regex =
  /^(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])(\.(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])){3}$/
const ipv6GroupRegex = /^[0-9a-f]{1,4}$/i

const isIPv6 = (input: string) => {
  const address = input
    .replace(/%[0-9a-z.\-:]+$/i, '') // zone ID, e.g. "%eth0"
    // A trailing dotted IPv4 address stands for the last two groups
    .replace(/(?<=:)[0-9.]+$/, (tail) => (ipv4Regex.test(tail) ? '0:0' : tail))
  const halves = address.split('::') // "::" may appear only once
  if (halves.length > 2) return false
  const groups = halves.flatMap((half) => (half ? half.split(':') : []))
  if (!groups.every((group) => ipv6GroupRegex.test(group))) return false
  return halves.length === 2 ? groups.length < 8 : groups.length === 8
}

const isIP = (input: string) => {
  if (!input.length) return false
  return ipv4Regex.test(input) || isIPv6(input)
}

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/ // intentionally non-exhaustive

// We use exact validator here because narrowing down to either 'true' or 'false'
// makes no sense.
export const bool = makeExactValidator<boolean>((input: string | boolean) => {
  switch (input) {
    case true:
    case 'true':
    case 't':
    case 'yes':
    case 'on':
    case '1':
      return true
    case false:
    case 'false':
    case 'f':
    case 'no':
    case 'off':
    case '0':
      return false
    default:
      throw new EnvError(`Invalid bool input: "${input}"`)
  }
})

export const num = makeValidator<number>((input: string) => {
  // Number() rejects trailing garbage ("30s") but accepts hex/binary/octal ("0x10");
  // parseFloat() rejects those prefixes and empty strings. Require both to agree.
  const coerced = Number(input)
  if (Number.isNaN(coerced) || coerced !== parseFloat(input)) {
    throw new EnvError(`Invalid number input: "${input}"`)
  }
  return coerced
})

export const str = makeValidator<string>((input: string) => {
  if (typeof input === 'string') return input
  throw new EnvError(`Not a string: "${input}"`)
})

export const email = makeValidator<string>((x: string) => {
  if (EMAIL_REGEX.test(x)) return x
  throw new EnvError(`Invalid email address: "${x}"`)
})

export const host = makeValidator<string>((input: string) => {
  if (!isFQDN(input) && !isIP(input)) {
    throw new EnvError(`Invalid host (domain or ip): "${input}"`)
  }
  return input
})

export const port = makeValidator<number>((input: string) => {
  const coerced = +input
  if (
    Number.isNaN(coerced) ||
    `${coerced}` !== `${input}` ||
    coerced % 1 !== 0 ||
    coerced < 1 ||
    coerced > 65535
  ) {
    throw new EnvError(`Invalid port input: "${input}"`)
  }
  return coerced
})

export const url = makeValidator<string>((x: string) => {
  try {
    const parsed = new URL(x)
    // Documented as "a URL with a protocol and hostname": opaque URLs such
    // as "javascript:alert(1)", "data:text/html,..." and "mailto:a@b.com"
    // parse fine but have no hostname.
    if (!parsed.hostname) {
      throw new EnvError(`Invalid url`)
    }
    return x
  } catch (e) {
    if (e instanceof EnvError) throw e
    // Not logging the url value as it could contain sensitive data
    throw new EnvError(`Invalid url`)
  }
})

/**
 * Unless passing a default property, it's recommended that you provide an explicit type parameter
 * for json validation if you're using TypeScript. Otherwise the output will be typed as `any`.
 * For example:
 *
 * ```ts
 * cleanEnv({
 *   MY_VAR: json<{ foo: number }>(),
 * })
 * ```
 */
export const json = makeStructuredValidator((x: string) => {
  try {
    return JSON.parse(x)
  } catch (e) {
    throw new EnvError(`Invalid json: "${x}"`)
  }
})
