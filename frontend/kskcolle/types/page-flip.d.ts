declare module "page-flip/dist/js/page-flip.module.js" {
  export interface PageFlipSettings {
    startPage?: number
    size?: "fixed" | "stretch"
    width: number
    height: number
    minWidth?: number
    maxWidth?: number
    minHeight?: number
    maxHeight?: number
    drawShadow?: boolean
    flippingTime?: number
    usePortrait?: boolean
    startZIndex?: number
    autoSize?: boolean
    maxShadowOpacity?: number
    showCover?: boolean
    mobileScrollSupport?: boolean
    clickEventForward?: boolean
    useMouseEvents?: boolean
    swipeDistance?: number
    showPageCorners?: boolean
    disableFlipByClick?: boolean
  }

  export interface PageFlipEvent {
    data: unknown
    object: PageFlip
  }

  export class PageFlip {
    constructor(element: HTMLElement, settings: PageFlipSettings)
    loadFromHTML(items: HTMLElement[] | NodeListOf<HTMLElement>): void
    on(event: "flip" | "changeOrientation" | "changeState" | "init" | "update", cb: (e: PageFlipEvent) => void): PageFlip
    flipNext(corner?: "top" | "bottom"): void
    flipPrev(corner?: "top" | "bottom"): void
    flip(page: number, corner?: "top" | "bottom"): void
    turnToPage(page: number): void
    getCurrentPageIndex(): number
    getPageCount(): number
    getOrientation(): "portrait" | "landscape"
    destroy(): void
    update(): void
  }
}
