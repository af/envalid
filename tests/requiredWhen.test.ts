import { describe, test, expect, vi, beforeEach } from 'vitest'
import { bool, cleanEnv, defaultReporter, EnvMissingError, num, EnvError } from '../src'
import { formatSpecDescription } from '../src/core'

vi.mock('../src/reporter')
const mockedDefaultReporter: vi.Mock = <vi.Mock<typeof defaultReporter>>defaultReporter
mockedDefaultReporter.mockImplementation(() => {})

describe('requiredWhen', () => {
  beforeEach(() => {
    mockedDefaultReporter.mockClear()
  })
  test("isn't required", () => {
    cleanEnv(
      {
        autoExtractId: 'true',
      },
      {
        autoExtractId: bool(),
        id: num({
          default: undefined,
          requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(1)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        autoExtractId: true,
        id: undefined,
      },
      errors: {},
    })
  })

  test("isn't required but empty string provided", () => {
    cleanEnv(
      {
        id: '',
      },
      {
        id: num({
          default: undefined,
          requiredWhen: () => false,
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(1)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        id: undefined,
      },
      errors: {},
    })

    cleanEnv(
      {
        autoExtractId: '',
      },
      {
        autoExtractId: bool({
          default: undefined,
          requiredWhen: () => false,
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(2)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        autoExtractId: undefined,
      },
      errors: {},
    })
  })

  test('required but not provided', () => {
    cleanEnv(
      {
        autoExtractId: 'false',
      },
      {
        autoExtractId: bool(),
        id: num({
          default: undefined,
          requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(1)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        autoExtractId: false,
        id: undefined,
      },
      errors: {
        id: new EnvMissingError(
          formatSpecDescription(
            num({
              default: undefined,
              requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
            }),
          ),
        ),
      },
    })
  })

  test('required and provided', () => {
    cleanEnv(
      {
        autoExtractId: 'false',
        id: '123',
      },
      {
        autoExtractId: bool(),
        id: num({
          default: undefined,
          requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(1)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        autoExtractId: false,
        id: 123,
      },
      errors: {},
    })
  })

  test('required but failed to parse', () => {
    cleanEnv(
      {
        autoExtractId: 'false',
        id: 'abc',
      },
      {
        autoExtractId: bool(),
        id: num({
          default: undefined,
          requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
        }),
      },
    )
    expect(mockedDefaultReporter).toHaveBeenCalledTimes(1)
    expect(mockedDefaultReporter).toHaveBeenCalledWith({
      env: {
        autoExtractId: false,
        id: undefined,
      },
      errors: {
        id: new EnvError(`Invalid number input: "abc"`),
      },
    })
  })

  test('throws EnvMissingError without invoking defaultReporter when reporter is null', () => {
    const spec = {
      autoExtractId: bool(),
      id: num({
        default: undefined,
        desc: 'Item ID',
        requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
      }),
    }

    expect(() => cleanEnv({ autoExtractId: 'false' }, spec, { reporter: null })).toThrow(
      EnvMissingError,
    )
    expect(mockedDefaultReporter).not.toHaveBeenCalled()

    const env = cleanEnv({ autoExtractId: 'true' }, spec, { reporter: null })
    expect(env).toEqual({ autoExtractId: true, id: undefined })
    expect(mockedDefaultReporter).not.toHaveBeenCalled()
  })

  test('passes requiredWhen errors to a custom reporter', () => {
    const customReporter = vi.fn()
    cleanEnv(
      { autoExtractId: 'false' },
      {
        autoExtractId: bool(),
        id: num({
          default: undefined,
          desc: 'Item ID',
          requiredWhen: (cleanedEnv) => !cleanedEnv['autoExtractId'],
        }),
      },
      { reporter: customReporter },
    )

    expect(mockedDefaultReporter).not.toHaveBeenCalled()
    expect(customReporter).toHaveBeenCalledTimes(1)
    expect(customReporter).toHaveBeenCalledWith({
      env: { autoExtractId: false, id: undefined },
      errors: { id: new EnvMissingError('Item ID') },
    })
  })
})
