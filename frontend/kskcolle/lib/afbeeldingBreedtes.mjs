/**
 * Breedtes waarin next/image een afbeelding kan opvragen.
 * Gedeeld door next.config.mjs en scripts/verklein-afbeeldingen.mjs: elke breedte die
 * hier staat, wordt tijdens de build aangemaakt.
 */
export const DEVICE_SIZES = [640, 828, 1080, 1200, 1920]
export const IMAGE_SIZES = [16, 32, 48, 64, 96, 128, 256, 384]
