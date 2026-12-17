export const invalidCourseIdMessage = 'Введите положительное целое число.'

export function isValidCourseId(value: string): boolean {
  return /^0*[1-9][0-9]*$/.test(value)
}
