import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { listTasks } from '../src/api/client'
import { loadUpcomingDeadlines } from '../src/api/upcomingDeadlines'
import { TaskFilters } from '../src/components/TaskFilters'
import { TaskForm } from '../src/components/TaskForm'
import { TaskTable } from '../src/components/TaskTable'
import type { Task } from '../src/types/tasks'

vi.mock('../src/api/client', () => ({ listTasks: vi.fn() }))
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('TaskTable', () => {
  it('показывает строки и задачу без срока', () => {
    const tasks = [{ id: 7, course_id: 3, due_at: null }]
    render(<TaskTable tasks={tasks} loading={false} onRetry={vi.fn()} />)

    const table = screen.getByRole('table', { name: 'Учебные задачи' })
    expect(within(table).getByRole('rowheader', { name: '#7' })).toBeTruthy()
    expect(within(table).getByText('Без срока')).toBeTruthy()
  })

  it('различает загрузку и пустой результат', () => {
    const onRetry = vi.fn()
    const { rerender } = render(<TaskTable tasks={[]} loading onRetry={onRetry} />)
    expect(screen.getByRole('status').textContent).toContain('Загружаем задачи')

    rerender(<TaskTable tasks={[]} loading={false} onRetry={onRetry} />)
    expect(screen.getByRole('status').textContent).toContain('Задач пока нет')
  })

  it('показывает ошибку и вызывает повтор по кнопке', () => {
    const onRetry = vi.fn()
    render(<TaskTable tasks={[]} loading={false} error="Нет связи с сервером." onRetry={onRetry} />)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Нет связи с сервером.')
    fireEvent.click(within(alert).getByRole('button', { name: 'Повторить' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

it('TaskFilters передаёт ID дисциплины и числовой размер страницы', () => {
  const onCourseChange = vi.fn()
  const onApply = vi.fn()
  render(<TaskFilters courseId="" limit={20} onCourseChange={onCourseChange} onApply={onApply} onReset={vi.fn()} />)

  fireEvent.change(screen.getByRole('textbox', { name: 'Дисциплина (ID)' }), { target: { value: '3' } })
  expect(onCourseChange).toHaveBeenCalledWith('3')
  fireEvent.change(screen.getByRole('combobox', { name: 'На странице' }), { target: { value: '50' } })
  expect(onApply).toHaveBeenCalledWith(50)
})

it('TaskForm связывает ошибку с обязательным полем и не вызывает onSubmit', () => {
  const prototype = HTMLDialogElement.prototype
  const methods = {
    showModal(this: HTMLDialogElement) { this.open = true },
    close(this: HTMLDialogElement) { this.open = false },
  }
  const stubbed = Object.entries(methods).filter(([name]) => !(name in prototype))
  for (const [name, method] of stubbed) {
    Object.defineProperty(prototype, name, { configurable: true, value: method })
  }
  try {
    const onSubmit = vi.fn()
    render(<TaskForm initialCourseId="" onClose={vi.fn()} onSubmit={onSubmit} />)
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    const field = screen.getByRole('textbox', {
      name: 'Дисциплина (ID)', description: 'Введите положительное целое число.',
    })
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(onSubmit).not.toHaveBeenCalled()
  } finally {
    cleanup()
    for (const [name] of stubbed) Reflect.deleteProperty(prototype, name)
  }
})

it('ближайшие дедлайны учитывают задачи за пределами первой страницы', async () => {
  const expired = new Date(Date.now() - 60_000).toISOString()
  const future = new Date(Date.now() + 60_000).toISOString()
  const firstPage: Task[] = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1, course_id: 3, due_at: expired,
  }))
  const nextPage: Task[] = [
    { id: 101, course_id: 3, due_at: future },
    { id: 102, course_id: 3, due_at: null },
  ]
  vi.mocked(listTasks)
    .mockResolvedValueOnce({ tasks: firstPage, total: 102 })
    .mockResolvedValueOnce({ tasks: nextPage, total: 102 })
  const signal = new AbortController().signal

  expect(await loadUpcomingDeadlines(3n, signal)).toEqual([nextPage[0]])
  expect(listTasks).toHaveBeenNthCalledWith(1, { course_id: 3n, limit: 100, offset: 0 }, signal)
  expect(listTasks).toHaveBeenNthCalledWith(2, { course_id: 3n, limit: 100, offset: 100 }, signal)
})
