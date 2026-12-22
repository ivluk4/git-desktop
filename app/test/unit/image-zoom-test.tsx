import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { Image, ImageDiffType } from '../../src/models/diff'
import { ImageContainer } from '../../src/ui/diff/image-diffs/image-container'
import { NewImageDiff } from '../../src/ui/diff/image-diffs/new-image-diff'
import { ModifiedImageDiff } from '../../src/ui/diff/image-diffs/modified-image-diff'
import {
  ClickZoomScale,
  DefaultImageZoomState,
  MaxImageZoom,
  MinImageZoom,
  clampPan,
  toggleClickZoom,
  zoomByWheel,
} from '../../src/ui/diff/image-diffs/image-zoom'

const sampleImage = new Image(
  new ArrayBuffer(0),
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk',
  'image/png',
  42
)

const sampleImage2 = new Image(
  new ArrayBuffer(0),
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8',
  'image/png',
  84
)

const rect = { left: 0, top: 0, width: 200, height: 100 }

function mockRect(el: HTMLElement) {
  jest.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    ...rect,
    right: 200,
    bottom: 100,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
}

function renderIntoContainer(element: React.ReactElement): {
  container: HTMLDivElement
  cleanup: () => void
} {
  const container = document.createElement('div')
  document.body.appendChild(container)
  ReactDOM.render(element, container)
  return {
    container,
    cleanup: () => {
      ReactDOM.unmountComponentAtNode(container)
      container.remove()
    },
  }
}

describe('image-zoom helpers', () => {
  it('toggles zoom on click between 1x and 2x', () => {
    const zoomedIn = toggleClickZoom(DefaultImageZoomState, 100, 50, rect)
    expect(zoomedIn.scale).toBe(ClickZoomScale)
    expect(zoomedIn.panX).toBe(0)
    expect(zoomedIn.panY).toBe(0)

    const zoomedOut = toggleClickZoom(zoomedIn, 100, 50, rect)
    expect(zoomedOut).toEqual(DefaultImageZoomState)
  })

  it('zooms toward clicked point when off-center', () => {
    const zoomedIn = toggleClickZoom(DefaultImageZoomState, 150, 25, rect)
    expect(zoomedIn.scale).toBe(ClickZoomScale)
    expect(zoomedIn.panX).toBeLessThan(0)
    expect(zoomedIn.panY).toBeGreaterThan(0)
  })

  it('zooms in and out with mouse wheel and clamps to bounds', () => {
    const zoomedIn = zoomByWheel(DefaultImageZoomState, -120, 100, 50, rect)
    expect(zoomedIn.scale).toBeGreaterThan(1)

    const maxed = zoomByWheel(
      { scale: MaxImageZoom, panX: 0, panY: 0 },
      -500,
      100,
      50,
      rect
    )
    expect(maxed.scale).toBe(MaxImageZoom)

    const zoomedOut = zoomByWheel(DefaultImageZoomState, 500, 100, 50, rect)
    expect(zoomedOut.scale).toBe(MinImageZoom)
    expect(zoomedOut.panX).toBe(0)
    expect(zoomedOut.panY).toBe(0)
  })

  it('clamps pan offsets to container bounds', () => {
    const clamped = clampPan(500, -500, 2, 200, 100)
    expect(clamped).toEqual({ panX: 100, panY: -50 })
    expect(clampPan(50, 50, 1, 200, 100)).toEqual({ panX: 0, panY: 0 })
  })
})

describe('ImageContainer zoom', () => {
  it('zooms in and out on click', () => {
    const { container, cleanup } = renderIntoContainer(
      <ImageContainer image={sampleImage} />
    )
    try {
      const wrapper = container.querySelector('.image-wrapper') as HTMLElement
      const img = container.querySelector('img') as HTMLImageElement
      mockRect(wrapper)

      expect(wrapper.classList.contains('zoomable')).toBe(true)
      expect(wrapper.classList.contains('zoomed')).toBe(false)

      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )
      expect(wrapper.classList.contains('zoomed')).toBe(true)
      expect(img.style.transform).toContain('scale(2)')

      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )
      expect(wrapper.classList.contains('zoomed')).toBe(false)
      expect(img.style.transform).toBe('')
    } finally {
      cleanup()
    }
  })

  it('zooms in and out on mouse wheel', () => {
    const { container, cleanup } = renderIntoContainer(
      <ImageContainer image={sampleImage} />
    )
    try {
      const wrapper = container.querySelector('.image-wrapper') as HTMLElement
      const img = container.querySelector('img') as HTMLImageElement
      mockRect(wrapper)

      wrapper.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: -120,
          clientX: 100,
          clientY: 50,
        })
      )
      expect(wrapper.classList.contains('zoomed')).toBe(true)
      expect(img.style.transform).toContain('scale(')

      wrapper.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: 500,
          clientX: 100,
          clientY: 50,
        })
      )
      expect(wrapper.classList.contains('zoomed-out')).toBe(true)
      expect(img.style.transform).toContain('scale(0.5)')

      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )
      expect(wrapper.classList.contains('zoomed')).toBe(false)
      expect(wrapper.classList.contains('zoomed-out')).toBe(false)
      expect(img.style.transform).toBe('')
    } finally {
      cleanup()
    }
  })

  it('pans on drag when zoomed without toggling zoom on release', () => {
    const { container, cleanup } = renderIntoContainer(
      <ImageContainer image={sampleImage} />
    )
    try {
      const wrapper = container.querySelector('.image-wrapper') as HTMLElement
      const img = container.querySelector('img') as HTMLImageElement
      mockRect(wrapper)

      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )
      expect(wrapper.classList.contains('zoomed')).toBe(true)

      wrapper.dispatchEvent(
        new MouseEvent('mousedown', {
          bubbles: true,
          button: 0,
          clientX: 100,
          clientY: 50,
        })
      )
      window.dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          clientX: 130,
          clientY: 60,
        })
      )
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 130, clientY: 60 })
      )

      expect(wrapper.classList.contains('zoomed')).toBe(true)
      expect(img.style.transform).toContain(
        'translate3d(30px, 10px, 0) scale(2)'
      )
    } finally {
      cleanup()
    }
  })
})

describe('NewImageDiff and ModifiedImageDiff zoom controls', () => {
  const originalResizeObserver = global.ResizeObserver

  beforeAll(() => {
    global.ResizeObserver = class {
      public observe() {}
      public unobserve() {}
      public disconnect() {}
    } as unknown as typeof ResizeObserver
  })

  afterAll(() => {
    global.ResizeObserver = originalResizeObserver
  })

  it('updates NewImageDiff zoom controls on click and reset', () => {
    const { container, cleanup } = renderIntoContainer(
      <NewImageDiff current={sampleImage} />
    )
    try {
      const wrapper = container.querySelector('.image-wrapper') as HTMLElement
      mockRect(wrapper)

      const resetBtn = container.querySelector(
        '.image-zoom-reset'
      ) as HTMLButtonElement
      expect(resetBtn.textContent).toBe('100%')

      wrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )
      expect(resetBtn.textContent).toBe('200%')

      resetBtn.click()
      expect(resetBtn.textContent).toBe('100%')
    } finally {
      cleanup()
    }
  })

  it('synchronizes zoom across both images in ModifiedImageDiff TwoUp mode', () => {
    const { container, cleanup } = renderIntoContainer(
      <ModifiedImageDiff
        previous={sampleImage}
        current={sampleImage2}
        diffType={ImageDiffType.TwoUp}
        onChangeDiffType={jest.fn()}
      />
    )
    try {
      const wrappers = container.querySelectorAll('.image-wrapper')
      expect(wrappers.length).toBe(2)

      const firstWrapper = wrappers[0] as HTMLElement
      mockRect(firstWrapper)

      firstWrapper.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 })
      )

      expect(wrappers[0].classList.contains('zoomed')).toBe(true)
      expect(wrappers[1].classList.contains('zoomed')).toBe(true)

      const resetBtn = container.querySelector(
        '.image-zoom-reset'
      ) as HTMLButtonElement
      expect(resetBtn.textContent).toBe('200%')
    } finally {
      cleanup()
    }
  })
})
