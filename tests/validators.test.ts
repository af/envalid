import { test, expect } from 'vitest'
import { cleanEnv, makeValidator, str, bool, num, email, host, port, url, json } from '../src'
import { assertPassthrough } from './utils'

const makeSilent = { reporter: null }

test('bool() works with various formats', () => {
  expect(() => cleanEnv({ FOO: 'asfd' }, { FOO: bool() }, makeSilent)).toThrow()

  const trueBool = cleanEnv({ FOO: true }, { FOO: bool() })
  expect(trueBool).toEqual({ FOO: true })

  const falseBool = cleanEnv({ FOO: false }, { FOO: bool() })
  expect(falseBool).toEqual({ FOO: false })

  const truthyNum = cleanEnv({ FOO: '1' }, { FOO: bool() })
  expect(truthyNum).toEqual({ FOO: true })
  const falsyNum = cleanEnv({ FOO: '0' }, { FOO: bool() })
  expect(falsyNum).toEqual({ FOO: false })

  const trueStr = cleanEnv({ FOO: 'true' }, { FOO: bool() })
  expect(trueStr).toEqual({ FOO: true })

  const falseStr = cleanEnv({ FOO: 'false' }, { FOO: bool() })
  expect(falseStr).toEqual({ FOO: false })

  const t = cleanEnv({ FOO: 't' }, { FOO: bool() })
  expect(t).toEqual({ FOO: true })
  const f = cleanEnv({ FOO: 'f' }, { FOO: bool() })
  expect(f).toEqual({ FOO: false })

  const yes = cleanEnv({ FOO: 'yes' }, { FOO: bool() })
  expect(yes).toEqual({ FOO: true })
  const no = cleanEnv({ FOO: 'no' }, { FOO: bool() })
  expect(no).toEqual({ FOO: false })

  const on = cleanEnv({ FOO: 'on' }, { FOO: bool() })
  expect(on).toEqual({ FOO: true })
  const off = cleanEnv({ FOO: 'off' }, { FOO: bool() })
  expect(off).toEqual({ FOO: false })

  expect(function withEmpty() {
    return cleanEnv({ FOO: '' }, { FOO: bool() }, makeSilent)
  }).toThrow()

  const defaultF = cleanEnv({}, { FOO: bool({ default: false }) })
  expect(defaultF).toEqual({ FOO: false })

  const defaultTWithWhitespace = cleanEnv(
    { FOO: ' ' },
    { FOO: bool({ default: true }) },
    makeSilent,
  )
  expect(defaultTWithWhitespace).toEqual({ FOO: true })
})

test('num()', () => {
  const withInt = cleanEnv({ FOO: '1' }, { FOO: num() })
  expect(withInt).toEqual({ FOO: 1 })

  const withFloat = cleanEnv({ FOO: '0.34' }, { FOO: num() })
  expect(withFloat).toEqual({ FOO: 0.34 })

  const withExponent = cleanEnv({ FOO: '1e3' }, { FOO: num() })
  expect(withExponent).toEqual({ FOO: 1000 })

  const withZero = cleanEnv({ FOO: 0 }, { FOO: num() })
  expect(withZero).toEqual({ FOO: 0 })

  expect(() => cleanEnv({ FOO: 'asdf' }, { FOO: num() }, makeSilent)).toThrow()

  expect(() => cleanEnv({ FOO: '' }, { FOO: num() }, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '   ' }, { FOO: num() }, makeSilent)).toThrow()

  // Malformed values with trailing characters should be rejected, not truncated (#261)
  // Note that the number variable explicitly DOES NOT support hex/binary/octal formats
  for (const bad of ['10_000', '30s', '1.2.3', '0x10', '0b11', '0o7']) {
    expect(() => cleanEnv({ FOO: bad }, { FOO: num() }, makeSilent)).toThrow()
  }

  const withNegative = cleanEnv({ FOO: '-1.5' }, { FOO: num() })
  expect(withNegative).toEqual({ FOO: -1.5 })
})

test('email()', () => {
  const spec = { FOO: email() }
  assertPassthrough({ FOO: 'foo@example.com' }, spec)
  assertPassthrough({ FOO: 'foo.bar@my.example.com' }, spec)

  expect(() => cleanEnv({ FOO: 'asdf@asdf' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '1' }, spec, makeSilent)).toThrow()
  // Clearly invalid addresses must not pass the permissive regex
  for (const invalid of [
    'foo@bar..com',
    '.foo@example.com',
    'foo.@example.com',
    'foo..bar@example.com',
    'foo@-example.com',
    'foo@example-.com',
    'foo@example.com.',
    'foo@example.c',
    'foo@example.123',
    'foo@[999.0.0.1]',
  ]) {
    expect(() => cleanEnv({ FOO: invalid }, spec, makeSilent)).toThrow()
  }
  assertPassthrough({ FOO: 'foo@[127.0.0.1]' }, spec)
  assertPassthrough({ FOO: 'foo@[IPv6:::1]' }, spec)
  assertPassthrough({ FOO: 'foo+tag@sub.example.co.uk' }, spec)
})

test('host()', () => {
  const spec = { FOO: host() }
  assertPassthrough({ FOO: 'example.com' }, spec)
  assertPassthrough({ FOO: 'localhost' }, spec)
  assertPassthrough({ FOO: '192.168.0.1' }, spec)
  assertPassthrough({ FOO: '2001:0db8:85a3:0000:0000:8a2e:0370:7334' }, spec)
  assertPassthrough({ FOO: '::' }, spec) // Unspecifed IPv6 address RFC4291
  assertPassthrough({ FOO: '::1' }, spec) // Loopback IPv6 address RFC4291
  assertPassthrough({ FOO: 'fe80::a%en1' }, spec) // Scoped IPv6 address RFC6874
  assertPassthrough({ FOO: '64:ff9b::1.1.1.1' }, spec) // NAT64 IPv4/IPv6 translation RFC6052

  expect(() => cleanEnv({ FOO: '' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: 'example.com.' }, spec, makeSilent)).toThrow()
  // Invalid IPv4 addresses must not pass as domain names
  expect(() => cleanEnv({ FOO: '256.256.256.256' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '999.1.1.1' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: 'example.123' }, spec, makeSilent)).toThrow()
  // Labels are at most 63 chars, the whole name at most 253
  expect(() => cleanEnv({ FOO: `${'a'.repeat(64)}.com` }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: `${'a.'.repeat(127)}com` }, spec, makeSilent)).toThrow()
  assertPassthrough({ FOO: `${'a'.repeat(63)}.com` }, spec)
  assertPassthrough({ FOO: '123.example.com' }, spec)
})

test('port()', () => {
  const spec = { FOO: port() }

  const with1 = cleanEnv({ FOO: '1' }, spec)
  expect(with1).toEqual({ FOO: 1 })
  const with80 = cleanEnv({ FOO: '80' }, spec)
  expect(with80).toEqual({ FOO: 80 })
  const with80Num = cleanEnv({ FOO: 80 }, spec)
  expect(with80Num).toEqual({ FOO: 80 })
  const with65535 = cleanEnv({ FOO: '65535' }, spec)
  expect(with65535).toEqual({ FOO: 65535 })

  expect(() => cleanEnv({ FOO: '' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '0' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '65536' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '042' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '42.0' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: '42.42' }, spec, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: 'hello' }, spec, makeSilent)).toThrow()
})

test('json()', () => {
  const env = cleanEnv({ FOO: '{"x": 123}' }, { FOO: json() })
  expect(env).toEqual({ FOO: { x: 123 } })

  expect(() => cleanEnv({ FOO: 'abc' }, { FOO: json() }, makeSilent)).toThrow()

  // default value should be passed through without running through JSON.parse()
  expect(
    cleanEnv(
      {},
      {
        FOO: json({ default: { x: 999 } }),
      },
    ),
  ).toEqual({ FOO: { x: 999 } })
})

test('url()', () => {
  assertPassthrough({ FOO: 'http://foo.com' }, { FOO: url() })
  assertPassthrough({ FOO: 'http://foo.com/bar/baz' }, { FOO: url() })
  assertPassthrough({ FOO: 'custom://foo.com/bar/baz?hi=1' }, { FOO: url() })

  expect(() => cleanEnv({ FOO: 'abc' }, { FOO: url() }, makeSilent)).toThrow()
  // A hostname is required: opaque URLs must not pass
  expect(() => cleanEnv({ FOO: 'javascript:alert(1)' }, { FOO: url() }, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: 'data:text/html,hello' }, { FOO: url() }, makeSilent)).toThrow()
  expect(() => cleanEnv({ FOO: 'mailto:foo@example.com' }, { FOO: url() }, makeSilent)).toThrow()
  assertPassthrough({ FOO: 'postgres://user:pass@db.example.com:5432/app' }, { FOO: url() })
})

test('str()', () => {
  expect(cleanEnv({ FOO: 'asdf' }, { FOO: str() })).toEqual({ FOO: 'asdf' })

  expect(function withWhitespace() {
    return cleanEnv({ FOO: ' ' }, { FOO: str() }, makeSilent)
  }).toThrow()

  const defaultWithWhitespace = cleanEnv(
    { FOO: ' ' },
    { FOO: str({ default: 'asdf' }) },
    makeSilent,
  )
  expect(defaultWithWhitespace).toEqual({ FOO: 'asdf' })

  expect(() => cleanEnv({ FOO: 42 }, { FOO: str() }, makeSilent)).toThrow()
})

test('custom types', () => {
  const alwaysFoo = makeValidator((_x) => 'foo')

  const fooEnv = cleanEnv({ FOO: 'asdf' }, { FOO: alwaysFoo() })
  expect(fooEnv).toEqual({ FOO: 'foo' })

  const hex10 = makeValidator((x) => {
    if (/^[a-f0-9]{10}$/.test(x)) return x
    throw new Error('need 10 hex chars')
  })
  assertPassthrough({ FOO: 'a0d9aacbde' }, { FOO: hex10() })
  expect(() => cleanEnv({ FOO: 'abc' }, { FOO: hex10() }, makeSilent)).toThrow(Error)

  // Default values work with custom validators as well
  const withDefault = cleanEnv({}, { FOO: hex10({ default: 'abcabcabc0' }) })
  expect(withDefault).toEqual({ FOO: 'abcabcabc0' })
})
