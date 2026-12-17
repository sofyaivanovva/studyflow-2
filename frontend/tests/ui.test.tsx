import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { Badge, Button, Card, Input, Modal, Select, Spinner } from '../src/components/ui'

afterEach(cleanup)

describe('Button', () => {
  it('показывает надпись и вызывает onClick', () => {
    const onClick = vi.fn()
    render(<Button variant="danger" size="sm" className="remove" onClick={onClick}>Удалить</Button>)

    const button = screen.getByRole('button', { name: 'Удалить' })
    expect(button.classList.contains('remove')).toBe(true)
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('блокирует нажатие отключённой кнопки', () => {
    const onClick = vi.fn()
    render(<Button disabled onClick={onClick}>Сохранить</Button>)

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Сохранить' })
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('показывает aria-busy и блокирует повторное нажатие при загрузке', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>Сохранить</Button>)
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Сохранить' })
    fireEvent.click(button)

    rerender(<Button loading onClick={onClick}>Сохранить</Button>)
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('Input', () => {
  it('отображает значение и передаёт изменения вызывающему коду', () => {
    const onChange = vi.fn()
    render(<Input label="Название" value="Эссе" onChange={event => onChange(event.currentTarget.value)} />)

    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Название' })
    expect(input.value).toBe('Эссе')
    fireEvent.change(input, { target: { value: 'Доклад' } })
    expect(onChange).toHaveBeenCalledWith('Доклад')
  })

  it('показывает ошибку и связывает её, подсказку и внешний текст с полем', () => {
    render(
      <>
        <span id="limit">До 100 символов</span>
        <Input
          label="Название"
          hint="Например, доклад"
          error="Введите название"
          aria-describedby="limit"
          required
          disabled
        />
      </>,
    )

    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Название',
      description: /(?=.*До 100 символов)(?=.*Например, доклад)(?=.*Введите название)/,
    })
    const error = screen.getByText('Введите название')
    expect(error.id).toBeTruthy()
    expect(input.getAttribute('aria-describedby')?.split(/\s+/)).toContain(error.id)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.required).toBe(true)
    expect(input.disabled).toBe(true)
  })
})

function ModalExample() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Открыть форму</button>
      <Modal open={open} title="Новая запись" onClose={() => setOpen(false)}>
        <Input label="Название" />
        <button type="button">Готово</button>
      </Modal>
    </>
  )
}

function openModal() {
  render(<ModalExample />)
  const trigger = screen.getByRole('button', { name: 'Открыть форму' })
  trigger.focus()
  fireEvent.click(trigger)
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Новая запись' })
  return { dialog, trigger }
}

describe('Modal', () => {
  const methods = {
    showModal(this: HTMLDialogElement) { this.open = true },
    close(this: HTMLDialogElement) { this.open = false },
  }
  const stubbedMethods: string[] = []

  beforeAll(() => {
    // jsdom отражает атрибут open, а методы нативного диалога могут отсутствовать.
    for (const [name, method] of Object.entries(methods)) {
      if (name in HTMLDialogElement.prototype) continue
      Object.defineProperty(HTMLDialogElement.prototype, name, { configurable: true, value: method })
      stubbedMethods.push(name)
    }
  })

  afterAll(() => {
    for (const name of stubbedMethods) Reflect.deleteProperty(HTMLDialogElement.prototype, name)
  })

  it('скрывает закрытый диалог и переводит фокус внутрь открытого', () => {
    render(<ModalExample />)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Открыть форму' }))

    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Новая запись' })
    expect(dialog.open).toBe(true)
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('закрывается по Escape и возвращает фокус на кнопку открытия', () => {
    const { dialog, trigger } = openModal()

    // В браузере Escape генерирует событие cancel нативного диалога.
    fireEvent(dialog, new Event('cancel', { cancelable: true }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('циклически переключает фокус на границах диалога', () => {
    const { dialog } = openModal()
    const first = within(dialog).getByRole('button', { name: 'Закрыть' })
    const last = within(dialog).getByRole('button', { name: 'Готово' })

    first.focus()
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)

    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
  })

  it('оставляет диалог открытым при клике внутри и закрывает по клику на оверлее', () => {
    const { dialog } = openModal()
    fireEvent.pointerDown(within(dialog).getByRole('button', { name: 'Готово' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Готово' }))
    expect(dialog.open).toBe(true)

    fireEvent.pointerDown(dialog)
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Остальные компоненты', () => {
  it('связывает подпись с нативным select и передаёт выбранное значение', () => {
    const onChange = vi.fn()
    render(
      <Select label="Дисциплина" defaultValue="1" onChange={event => onChange(event.currentTarget.value)}>
        <option value="1">Физика</option>
        <option value="2">Математика</option>
      </Select>,
    )

    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Дисциплина' })
    expect(select.value).toBe('1')
    fireEvent.change(select, { target: { value: '2' } })
    expect(onChange).toHaveBeenCalledWith('2')
  })

  it('показывает текст бейджа и доступный индикатор, пропуская декоративный индикатор', () => {
    render(
      <Card header={<h2>Сводка</h2>}>
        <Badge tone="success">Выполнено</Badge>
        <Spinner label="Загружаем сводку" />
        <Spinner decorative />
      </Card>,
    )

    expect(screen.getByRole('heading', { name: 'Сводка' })).toBeTruthy()
    expect(screen.getByText('Выполнено')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Загружаем сводку')
  })
})
