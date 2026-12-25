import type {
  Compiled3DModel,
  CompiledPart,
  CompiledUI,
  DemoPresetId,
  StrokeData,
  StudioMode,
} from '../types/studio'

export interface StrokeSummary {
  strokeCount: number
  totalPoints: number
  dominantColor: string
  width: number
  height: number
  depth: number
  aspectRatio: number
  closedLoops: number
  symmetry: number
}

function makePart(
  name: string,
  shape: CompiledPart['shape'],
  position: [number, number, number],
  rotation: [number, number, number],
  scale: [number, number, number],
  color: string,
  metalness: number,
  roughness: number,
  emissive = '#000000',
  emissiveIntensity = 0,
  transmission = 0,
): CompiledPart {
  return {
    name,
    shape,
    position,
    rotation,
    scale,
    material: { color, metalness, roughness, transmission, emissive, emissiveIntensity },
  }
}

function buildChronometerModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Titanium Case Body', 'cylinder', [0, 0, -0.06], [Math.PI / 2, 0, 0], [0.96, 0.34, 0.96], '#2A3344', 0.9, 0.24),
    makePart('Obsidian Sunray Dial', 'cylinder', [0, 0, 0.08], [Math.PI / 2, 0, 0], [0.82, 0.06, 0.82], '#0A0D14', 0.65, 0.32),
    makePart('Champagne Gold Bezel', 'torus', [0, 0, 0.12], [0, 0, 0], [0.88, 0.88, 0.72], '#C9A84C', 0.96, 0.14, '#3D2E08', 0.18),
    makePart('Lume Chapter Ring', 'ring', [0, 0, 0.118], [0, 0, 0], [0.76, 0.76, 1], accentHex, 0.2, 0.3, accentHex, 0.85),
    makePart('Sapphire Crystal Glass', 'cylinder', [0, 0, 0.16], [Math.PI / 2, 0, 0], [0.82, 0.03, 0.82], '#DCEBFF', 0.05, 0.03, '#000000', 0, 0.84),
    makePart('Tourbillon Cage', 'torusKnot', [0, -0.34, 0.116], [0, 0, 0], [0.11, 0.11, 0.04], '#C9A84C', 0.95, 0.16, '#C9A84C', 0.3),
    makePart('Center Pinion Cap', 'sphere', [0, 0, 0.145], [0, 0, 0], [0.068, 0.068, 0.04], '#C9A84C', 0.96, 0.12),
    makePart('Hour Hand', 'box', [-0.14, 0.09, 0.132], [0, 0, -0.58], [0.045, 0.38, 0.016], '#F4F4F5', 0.88, 0.18, '#E2E8F0', 0.4),
    makePart('Minute Hand', 'box', [0.22, 0.13, 0.14], [0, 0, -1.04], [0.032, 0.56, 0.014], '#F8FAFC', 0.9, 0.16, '#FFFFFF', 0.45),
    makePart('Aero Seconds Needle', 'box', [-0.08, -0.22, 0.146], [0, 0, 0.35], [0.014, 0.62, 0.01], accentHex, 0.4, 0.2, accentHex, 1.5),
    makePart('Knurled Winding Crown', 'cylinder', [1.02, 0, -0.05], [0, 0, Math.PI / 2], [0.14, 0.14, 0.14], '#C9A84C', 0.95, 0.26),
    makePart('Upper Chrono Pusher', 'cylinder', [0.91, 0.44, -0.05], [0, 0, Math.PI / 2 - 0.42], [0.075, 0.15, 0.075], '#394458', 0.9, 0.22),
    makePart('Lower Chrono Pusher', 'cylinder', [0.91, -0.44, -0.05], [0, 0, Math.PI / 2 + 0.42], [0.075, 0.15, 0.075], '#394458', 0.9, 0.22),
    makePart('Top Lug Bridge', 'box', [0, 0.96, -0.08], [-0.08, 0, 0], [0.84, 0.34, 0.24], '#2E3749', 0.88, 0.24),
    makePart('Bottom Lug Bridge', 'box', [0, -0.96, -0.08], [0.08, 0, 0], [0.84, 0.34, 0.24], '#2E3749', 0.88, 0.24),
    makePart('Top Strap Link 1', 'box', [0, 1.24, -0.14], [-0.28, 0, 0], [0.76, 0.28, 0.14], '#222A38', 0.72, 0.38),
    makePart('Bottom Strap Link 1', 'box', [0, -1.24, -0.14], [0.28, 0, 0], [0.76, 0.28, 0.14], '#222A38', 0.72, 0.38),
  ]
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2
    const isCardinal = i % 3 === 0
    parts.push(
      makePart(
        `Hour Index ${i === 0 ? 12 : i}`,
        'box',
        [Math.sin(angle) * 0.66, Math.cos(angle) * 0.66, 0.122],
        [0, 0, -angle],
        [isCardinal ? 0.05 : 0.028, isCardinal ? 0.14 : 0.09, 0.024],
        isCardinal ? '#C9A84C' : '#E2E8F0',
        0.94,
        0.16,
        isCardinal ? '#C9A84C' : accentHex,
        isCardinal ? 0.35 : 0.22,
      ),
    )
  }

  return {
    name: 'Obsidian Tourbillon Chronometer',
    category: 'Horology · Industrial Luxury',
    description:
      'Grade-5 brushed titanium case with champagne gold bezel, open-heart tourbillon aperture, sapphire crystal, and luminous sweeping seconds needle.',
    dimensions: '42.0 × 49.4 × 11.2 mm',
    inferredIntent: 'Chronometer Watch',
    confidence: 92,
    alternatives: ['Smart Compass', 'Desk Clock'],
    parts,
  }
}

function buildLampModel(accentHex: string): Compiled3DModel {
  return {
    name: 'Bauhaus Cantilever Desk Lamp',
    category: 'Architectural Lighting',
    description:
      'Weighted matte-slate plinth supporting twin articulated brass arms, precision elbow knuckle, spun obsidian dome shade, and warm tungsten diffuser.',
    dimensions: '280 × 520 × 210 mm',
    inferredIntent: 'Desk Lamp',
    confidence: 90,
    alternatives: ['Studio Microphone', 'Camera Rig'],
    parts: [
      makePart('Weighted Slate Plinth', 'cylinder', [-0.28, -1.04, 0], [0, 0, 0], [0.74, 0.16, 0.74], '#1F2633', 0.45, 0.48),
      makePart('Plinth Brass Collar', 'torus', [-0.28, -0.94, 0], [Math.PI / 2, 0, 0], [0.69, 0.69, 0.3], '#C9A84C', 0.94, 0.18),
      makePart('Plinth Felt Pad', 'cylinder', [-0.28, -1.13, 0], [0, 0, 0], [0.7, 0.03, 0.7], '#0D1016', 0.1, 0.9),
      makePart('Touch Dimmer Puck', 'cylinder', [0.12, -0.94, 0.22], [0, 0, 0], [0.09, 0.045, 0.09], accentHex, 0.5, 0.25, accentHex, 1.4),
      makePart('Base Stem Mount', 'cylinder', [-0.28, -0.84, 0], [0, 0, 0], [0.14, 0.22, 0.14], '#C9A84C', 0.94, 0.18),
      makePart('Base Tension Collar', 'torus', [-0.28, -0.74, 0], [Math.PI / 2, 0, 0], [0.14, 0.14, 0.38], '#2A3344', 0.9, 0.22),
      makePart('Lower Articulated Arm', 'cylinder', [-0.455, -0.22, 0], [0, 0, 0.275], [0.056, 1.29, 0.056], '#C9A84C', 0.94, 0.18),
      makePart('Lower Strut Counter-Rod', 'cylinder', [-0.36, -0.22, 0.08], [0, 0, 0.275], [0.018, 1.15, 0.018], '#8B7435', 0.92, 0.24),
      makePart('Pivot Elbow Sphere', 'sphere', [-0.63, 0.4, 0], [0, 0, 0], [0.125, 0.125, 0.125], '#2A3344', 0.9, 0.22),
      makePart('Elbow Knurled Knob', 'cylinder', [-0.63, 0.4, 0.12], [Math.PI / 2, 0, 0], [0.06, 0.09, 0.06], '#C9A84C', 0.95, 0.18),
      makePart('Upper Cantilever Arm', 'cylinder', [-0.075, 0.73, 0], [0, 0, -1.033], [0.05, 1.29, 0.05], '#C9A84C', 0.94, 0.18),
      makePart('Upper Tension Rod', 'cylinder', [-0.075, 0.82, 0.07], [0, 0, -1.033], [0.016, 1.1, 0.016], '#8B7435', 0.92, 0.24),
      makePart('Shade Swivel Joint', 'sphere', [0.48, 1.06, 0], [0, 0, 0], [0.105, 0.105, 0.105], '#2A3344', 0.9, 0.22),
      makePart('Shade Finial Cap', 'cylinder', [0.49, 1.15, 0], [0, 0, 0.3], [0.12, 0.08, 0.12], '#C9A84C', 0.95, 0.16),
      makePart('Spun Obsidian Shade Dome', 'cone', [0.58, 0.72, 0], [0, 0, 0.3], [0.72, 0.56, 0.72], '#1D2433', 0.78, 0.24),
      makePart('Shade Accent Trim Ring', 'torus', [0.66, 0.46, 0], [Math.PI / 2, 0.3, 0], [0.67, 0.67, 0.32], '#C9A84C', 0.96, 0.14, '#C9A84C', 0.35),
      makePart('Warm Tungsten Diffuser Bulb', 'sphere', [0.64, 0.45, 0], [0, 0, 0], [0.22, 0.18, 0.22], '#FFF0C9', 0, 0.14, '#FFB347', 2.1, 0.1),
      makePart('Aperture Halo Glow Ring', 'ring', [0.66, 0.44, 0], [Math.PI / 2, 0.3, 0], [0.5, 0.5, 1], '#FFD27D', 0, 0.18, accentHex, 1.5),
    ],
  }
}

function buildAeroDroneModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Carbon Monocoque Body', 'capsule', [0, 0.05, 0], [Math.PI / 2, 0, 0], [0.4, 0.52, 0.28], '#222A38', 0.84, 0.26),
    makePart('Avionics Dorsal Canopy', 'sphere', [0, 0.22, -0.04], [0, 0, 0], [0.38, 0.18, 0.58], '#313C50', 0.9, 0.18),
    makePart('Battery Pack Bay', 'box', [0, 0.04, -0.34], [0, 0, 0], [0.52, 0.2, 0.42], '#181E29', 0.8, 0.34),
    makePart('Forward Lidar Visor', 'box', [0, 0.12, 0.56], [0.2, 0, 0], [0.42, 0.08, 0.12], '#0A0D14', 0.5, 0.12, accentHex, 0.9),
    makePart('3-Axis Gimbal Pod', 'sphere', [0, -0.1, 0.62], [0, 0, 0], [0.22, 0.22, 0.22], '#161C27', 0.88, 0.2),
    makePart('Optical Sensor Ring', 'ring', [0, -0.1, 0.84], [0, 0, 0], [0.13, 0.13, 1], accentHex, 0.1, 0.12, accentHex, 1.7),
    makePart('Left Landing Skid', 'cylinder', [-0.42, -0.4, 0], [Math.PI / 2, 0, 0], [0.036, 1.12, 0.036], '#343E52', 0.86, 0.32),
    makePart('Right Landing Skid', 'cylinder', [0.42, -0.4, 0], [Math.PI / 2, 0, 0], [0.036, 1.12, 0.036], '#343E52', 0.86, 0.32),
  ]

  const armConfigs: ReadonlyArray<{ x: number; z: number; yaw: number; led: string; label: string }> = [
    { x: -1, z: 1, yaw: -0.78, led: '#34D399', label: 'FL' },
    { x: 1, z: 1, yaw: 0.78, led: '#FF4D00', label: 'FR' },
    { x: -1, z: -1, yaw: 0.78, led: '#00F0FF', label: 'RL' },
    { x: 1, z: -1, yaw: -0.78, led: '#00F0FF', label: 'RR' },
  ]

  for (const arm of armConfigs) {
    parts.push(
      makePart(`Carbon Arm ${arm.label}`, 'box', [arm.x * 0.56, 0.06, arm.z * 0.48], [0, arm.yaw, 0], [0.09, 0.065, 1.05], '#232B3A', 0.82, 0.32),
      makePart(`Motor Hub ${arm.label}`, 'cylinder', [arm.x * 0.96, 0.14, arm.z * 0.82], [0, 0, 0], [0.16, 0.14, 0.16], '#C9A84C', 0.95, 0.18),
      makePart(`Rotor Shroud ${arm.label}`, 'torus', [arm.x * 0.96, 0.22, arm.z * 0.82], [Math.PI / 2, 0, 0], [0.46, 0.46, 0.22], '#2B3548', 0.78, 0.24, arm.led, 0.32),
      makePart(`Nav Beacon ${arm.label}`, 'sphere', [arm.x * 0.96, 0.04, arm.z * 0.82], [0, 0, 0], [0.055, 0.055, 0.055], arm.led, 0, 0.15, arm.led, 1.8),
    )
  }

  return {
    name: 'Aero-X4 Autonomous Quadrotor',
    category: 'Aerospace · Carbon UAV',
    description:
      'Ultra-light carbon monocoque airframe with swept diagonal booms, brass-anodized brushless hubs, shrouded rotors, and forward 3-axis optical gimbal.',
    dimensions: '485 × 415 × 148 mm',
    inferredIntent: 'Quadcopter Drone',
    confidence: 91,
    alternatives: ['RC Hovercraft', 'Orbital Probe'],
    parts,
  }
}

function buildSportsCarModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Lower Carbon Chassis', 'box', [0, -0.22, 0], [0, 0, 0], [1.14, 0.24, 2.38], '#1C222E', 0.86, 0.24),
    makePart('Sculpted Body Shell', 'box', [0, -0.02, -0.04], [0, 0, 0], [1.18, 0.22, 2.18], '#293244', 0.92, 0.18),
    makePart('Sloped Aero Hood', 'box', [0, 0.06, 0.74], [0.16, 0, 0], [1.08, 0.14, 0.76], '#2E384D', 0.92, 0.16),
    makePart('Front Carbon Splitter', 'box', [0, -0.32, 1.18], [0, 0, 0], [1.22, 0.05, 0.28], '#12161E', 0.6, 0.4),
    makePart('Rear Diffuser Apron', 'box', [0, -0.28, -1.16], [0, 0, 0], [1.18, 0.12, 0.24], '#12161E', 0.6, 0.4),
    makePart('Teardrop Glass Canopy', 'sphere', [0, 0.22, -0.1], [0, 0, 0], [0.48, 0.26, 0.82], '#8CC8FF', 0.08, 0.04, '#000000', 0, 0.78),
    makePart('Roof Carbon Spine', 'box', [0, 0.42, -0.18], [0, 0, 0], [0.76, 0.06, 0.78], '#1B212C', 0.88, 0.2),
    makePart('GT Wing Blade', 'box', [0, 0.34, -1.08], [-0.14, 0, 0], [1.24, 0.05, 0.28], '#1F2633', 0.86, 0.2),
    makePart('Wing Pylon L', 'box', [-0.36, 0.18, -1.06], [0.18, 0, 0], [0.05, 0.32, 0.16], '#C9A84C', 0.94, 0.18),
    makePart('Wing Pylon R', 'box', [0.36, 0.18, -1.06], [0.18, 0, 0], [0.05, 0.32, 0.16], '#C9A84C', 0.94, 0.18),
    makePart('Headlight Strip L', 'box', [-0.42, 0.04, 1.13], [0, 0, 0], [0.28, 0.045, 0.05], '#E0F7FF', 0.1, 0.1, '#00F0FF', 2.0),
    makePart('Headlight Strip R', 'box', [0.42, 0.04, 1.13], [0, 0, 0], [0.28, 0.045, 0.05], '#E0F7FF', 0.1, 0.1, '#00F0FF', 2.0),
    makePart('Taillight Lightbar', 'box', [0, 0.04, -1.16], [0, 0, 0], [1.02, 0.05, 0.05], accentHex, 0.1, 0.12, accentHex, 1.9),
    makePart('Exhaust Twin Tips', 'cylinder', [0, -0.26, -1.24], [Math.PI / 2, 0, 0], [0.08, 0.14, 0.08], '#C9A84C', 0.96, 0.18),
  ]

  const wheels: ReadonlyArray<[number, number, string]> = [
    [-0.64, 0.72, 'FL'],
    [0.64, 0.72, 'FR'],
    [-0.64, -0.74, 'RL'],
    [0.64, -0.74, 'RR'],
  ]
  for (const [wx, wz, lbl] of wheels) {
    parts.push(
      makePart(`Tire ${lbl}`, 'torus', [wx, -0.28, wz], [0, Math.PI / 2, 0], [0.28, 0.28, 0.85], '#111419', 0.12, 0.82),
      makePart(`Alloy Rim ${lbl}`, 'cylinder', [wx, -0.28, wz], [0, 0, Math.PI / 2], [0.19, 0.18, 0.19], '#C9A84C', 0.96, 0.18),
    )
  }

  return {
    name: 'Apex GT-R Obsidian Coupe',
    category: 'Automotive · Concept Hypercar',
    description:
      'Low-slung mid-engine carbon coupe with teardrop glass canopy, splitter/diffuser aero kit, elevated GT wing, gold forged wheels, and LED lightbars.',
    dimensions: '4,580 × 2,020 × 1,210 mm',
    inferredIntent: 'Sports Car',
    confidence: 89,
    alternatives: ['F1 Racer', 'Cyber Coupe'],
    parts,
  }
}

function buildShipModel(accentHex: string): Compiled3DModel {
  return {
    name: 'Solstice Hydrofoil Yacht',
    category: 'Marine · Performance Vessel',
    description:
      'Wave-piercing carbon hull with swept bow prow, tinted deckhouse bridge, soaring aluminum mast, twin billowing sails, and accent deck lighting.',
    dimensions: '18.4 × 4.6 × 16.2 m',
    inferredIntent: 'Sailing Ship',
    confidence: 87,
    alternatives: ['Speedboat', 'Trimaran'],
    parts: [
      makePart('Main Keel Hull', 'box', [0, -0.58, 0], [0, 0, 0], [0.88, 0.34, 2.2], '#1E2532', 0.78, 0.28),
      makePart('Hull Upper Chine', 'box', [0, -0.4, -0.06], [0, 0, 0], [1.0, 0.2, 2.02], '#2B3548', 0.82, 0.22),
      makePart('Tapered Bow Prow', 'cone', [0, -0.44, 1.32], [Math.PI / 2, 0, 0], [0.46, 0.72, 0.28], '#2B3548', 0.84, 0.22),
      makePart('Waterline Accent Strip', 'box', [0, -0.58, 0.06], [0, 0, 0], [1.02, 0.04, 2.24], accentHex, 0.2, 0.2, accentHex, 1.2),
      makePart('Teak Foredeck', 'box', [0, -0.28, 0.28], [0, 0, 0], [0.86, 0.04, 1.56], '#7C5E3B', 0.2, 0.62),
      makePart('Stern Transom Step', 'box', [0, -0.46, -1.14], [0, 0, 0], [0.84, 0.16, 0.16], '#222A38', 0.8, 0.28),
      makePart('Submerged Keel Fin', 'box', [0, -0.94, 0.04], [0, 0, 0], [0.06, 0.56, 0.62], '#131720', 0.85, 0.25),
      makePart('Keel Ballast Bulb', 'capsule', [0, -1.2, 0.06], [Math.PI / 2, 0, 0], [0.08, 0.34, 0.08], '#C9A84C', 0.94, 0.18),
      makePart('Bridge Deckhouse', 'box', [0, -0.1, -0.24], [0, 0, 0], [0.7, 0.26, 0.92], '#E2E8F0', 0.35, 0.24),
      makePart('Wraparound Bridge Glass', 'box', [0, -0.06, -0.16], [0, 0, 0], [0.73, 0.14, 0.68], '#0E1F2E', 0.15, 0.06, '#00F0FF', 0.25, 0.6),
      makePart('Primary Aluminum Mast', 'cylinder', [0, 0.58, 0.16], [0, 0, 0], [0.042, 1.72, 0.042], '#C9A84C', 0.95, 0.18),
      makePart('Horizontal Boom Spar', 'cylinder', [0, 0.14, -0.28], [Math.PI / 2, 0, 0], [0.032, 0.88, 0.032], '#C9A84C', 0.95, 0.18),
      makePart('Main Triangle Sail', 'cone', [0, 0.72, -0.24], [0, 0, 0], [0.03, 1.28, 0.74], '#F1F5F9', 0.05, 0.72),
      makePart('Forward Jib Sail', 'cone', [0, 0.58, 0.68], [-0.26, 0, 0], [0.025, 1.18, 0.62], '#CBD5E1', 0.05, 0.72),
      makePart('Masthead Nav Beacon', 'sphere', [0, 1.46, 0.16], [0, 0, 0], [0.055, 0.055, 0.055], accentHex, 0, 0.15, accentHex, 1.8),
      makePart('Stern Radar Arch', 'torus', [0, -0.06, -0.84], [0, 0, 0], [0.34, 0.34, 0.28], '#2E384D', 0.88, 0.2),
      makePart('Port Foil Wing', 'box', [-0.62, -0.78, 0.08], [0, 0, 0.25], [0.56, 0.04, 0.18], '#222A38', 0.9, 0.22),
      makePart('Starboard Foil Wing', 'box', [0.62, -0.78, 0.08], [0, 0, -0.25], [0.56, 0.04, 0.18], '#222A38', 0.9, 0.22),
    ],
  }
}

function buildRocketModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Primary Fuselage Tank', 'cylinder', [0, -0.05, 0], [0, 0, 0], [0.34, 1.56, 0.34], '#CBD5E1', 0.92, 0.2),
    makePart('Ogive Nosecone', 'cone', [0, 1.06, 0], [0, 0, 0], [0.34, 0.7, 0.34], '#E2E8F0', 0.94, 0.16),
    makePart('Nose Tip Probe', 'cylinder', [0, 1.46, 0], [0, 0, 0], [0.02, 0.22, 0.02], '#C9A84C', 0.96, 0.16),
    makePart('Interstage Obsidian Ring', 'cylinder', [0, 0.56, 0], [0, 0, 0], [0.352, 0.14, 0.352], '#1C222E', 0.86, 0.26),
    makePart('Upper Telemetry Band', 'torus', [0, 0.64, 0], [Math.PI / 2, 0, 0], [0.35, 0.35, 0.25], accentHex, 0.2, 0.2, accentHex, 1.3),
    makePart('Crew Viewport Ring', 'torus', [0, 0.82, 0.31], [0, 0, 0], [0.1, 0.1, 0.32], '#C9A84C', 0.95, 0.16),
    makePart('Viewport Glass', 'sphere', [0, 0.82, 0.3], [0, 0, 0], [0.088, 0.088, 0.04], '#0B1929', 0.1, 0.05, '#00F0FF', 0.6),
    makePart('Lower Aft Skirt', 'cylinder', [0, -0.78, 0], [0, 0, 0], [0.36, 0.18, 0.36], '#1F2633', 0.88, 0.26),
    makePart('Primary Engine Bell', 'cone', [0, -1.04, 0], [Math.PI, 0, 0], [0.22, 0.38, 0.22], '#2A3344', 0.92, 0.22),
    makePart('Plasma Core Glow', 'sphere', [0, -1.18, 0], [0, 0, 0], [0.16, 0.24, 0.16], '#FFF0C9', 0, 0.1, accentHex, 2.2),
  ]

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2
    parts.push(
      makePart(`Delta Fin ${i + 1}`, 'box', [Math.cos(a) * 0.44, -0.68, Math.sin(a) * 0.44], [0, -a, 0], [0.34, 0.48, 0.045], '#232B3A', 0.88, 0.24),
      makePart(`Grid Fin ${i + 1}`, 'box', [Math.cos(a) * 0.39, 0.46, Math.sin(a) * 0.39], [0, -a, 0], [0.14, 0.03, 0.16], '#C9A84C', 0.94, 0.22),
    )
  }

  return {
    name: 'AERO-V Orbital Launch Vehicle',
    category: 'Aerospace · Heavy Lift',
    description:
      'Brushed stainless launch stack with pointed ogive fairing, crew cupola viewport, obsidian interstage ring, titanium grid fins, and glowing plasma bell.',
    dimensions: '9.0 × 52.0 m (scale)',
    inferredIntent: 'Orbital Rocket',
    confidence: 91,
    alternatives: ['Space Shuttle', 'Supersonic Jet'],
    parts,
  }
}

function buildChairModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Seat Bentwood Shell', 'box', [0, -0.06, 0.04], [0.06, 0, 0], [1.04, 0.12, 0.92], '#5E4026', 0.2, 0.42),
    makePart('Seat Obsidian Cushion', 'box', [0, 0.05, 0.04], [0.06, 0, 0], [0.96, 0.14, 0.84], '#181D27', 0.18, 0.58),
    makePart('Lower Back Shell', 'box', [0, 0.42, -0.44], [-0.26, 0, 0], [0.98, 0.62, 0.1], '#5E4026', 0.2, 0.42),
    makePart('Lower Back Cushion', 'box', [0, 0.44, -0.34], [-0.26, 0, 0], [0.9, 0.56, 0.14], '#1A202B', 0.18, 0.58),
    makePart('Headrest Shell', 'box', [0, 0.96, -0.58], [-0.22, 0, 0], [0.76, 0.36, 0.1], '#5E4026', 0.2, 0.42),
    makePart('Headrest Cushion', 'box', [0, 0.98, -0.49], [-0.22, 0, 0], [0.7, 0.32, 0.12], '#1A202B', 0.18, 0.58),
    makePart('Armrest Left', 'box', [-0.56, 0.24, -0.04], [0, 0, 0], [0.14, 0.08, 0.72], '#222836', 0.3, 0.45),
    makePart('Armrest Right', 'box', [0.56, 0.24, -0.04], [0, 0, 0], [0.14, 0.08, 0.72], '#222836', 0.3, 0.45),
    makePart('Arm Support L', 'cylinder', [-0.54, 0.08, -0.06], [0, 0, 0], [0.032, 0.3, 0.032], '#C9A84C', 0.94, 0.18),
    makePart('Arm Support R', 'cylinder', [0.54, 0.08, -0.06], [0, 0, 0], [0.032, 0.3, 0.032], '#C9A84C', 0.94, 0.18),
    makePart('Pneumatic Stem Column', 'cylinder', [0, -0.52, -0.04], [0, 0, 0], [0.075, 0.76, 0.075], '#94A3B8', 0.94, 0.18),
    makePart('Under-Seat Accent Ring', 'torus', [0, -0.18, -0.04], [Math.PI / 2, 0, 0], [0.18, 0.18, 0.32], accentHex, 0.4, 0.22, accentHex, 0.9),
  ]

  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2
    parts.push(
      makePart(`Star Base Spoke ${i + 1}`, 'box', [Math.cos(a) * 0.36, -0.88, -0.04 + Math.sin(a) * 0.36], [0, -a, -0.06], [0.72, 0.06, 0.075], '#CBD5E1', 0.92, 0.2),
    )
  }

  return {
    name: 'Atelier Lounge Chair No. 7',
    category: 'Furniture · Mid-Century Modern',
    description:
      'Molded walnut shell cradling supple obsidian leather cushions atop a brushed champagne-brass frame and five-star cast aluminum swivel base.',
    dimensions: '840 × 850 × 820 mm',
    inferredIntent: 'Lounge Chair',
    confidence: 86,
    alternatives: ['Studio Stool', 'Gaming Throne'],
    parts,
  }
}

function buildHeadphonesModel(accentHex: string): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Spring Steel Headband', 'torus', [0, 0.28, 0], [0, 0, 0], [0.78, 0.78, 0.42], '#2B3445', 0.92, 0.2),
    makePart('Leather Crown Cushion', 'torus', [0, 0.24, 0], [0, 0, 0], [0.72, 0.72, 0.56], '#171B24', 0.16, 0.62),
    makePart('Headband Gold Trim L', 'cylinder', [-0.74, 0.3, 0], [0, 0, 0.12], [0.06, 0.16, 0.06], '#C9A84C', 0.96, 0.16),
    makePart('Headband Gold Trim R', 'cylinder', [0.74, 0.3, 0], [0, 0, -0.12], [0.06, 0.16, 0.06], '#C9A84C', 0.96, 0.16),
    makePart('Slider Yoke Left', 'cylinder', [-0.76, -0.04, 0], [0, 0, 0.05], [0.036, 0.54, 0.036], '#C9A84C', 0.95, 0.18),
    makePart('Slider Yoke Right', 'cylinder', [0.76, -0.04, 0], [0, 0, -0.05], [0.036, 0.54, 0.036], '#C9A84C', 0.95, 0.18),
    makePart('Earcup Shell Left', 'cylinder', [-0.76, -0.44, 0], [0, 0, Math.PI / 2], [0.42, 0.22, 0.42], '#232B3A', 0.9, 0.2),
    makePart('Earcup Shell Right', 'cylinder', [0.76, -0.44, 0], [0, 0, Math.PI / 2], [0.42, 0.22, 0.42], '#232B3A', 0.9, 0.2),
    makePart('Ear Cushion Left', 'torus', [-0.62, -0.44, 0], [0, Math.PI / 2, 0], [0.34, 0.34, 0.72], '#11151E', 0.12, 0.7),
    makePart('Ear Cushion Right', 'torus', [0.62, -0.44, 0], [0, Math.PI / 2, 0], [0.34, 0.34, 0.72], '#11151E', 0.12, 0.7),
    makePart('Acoustic Ring Left', 'ring', [-0.88, -0.44, 0], [0, Math.PI / 2, 0], [0.3, 0.3, 1], accentHex, 0.4, 0.2, accentHex, 1.3),
    makePart('Acoustic Ring Right', 'ring', [0.88, -0.44, 0], [0, Math.PI / 2, 0], [0.3, 0.3, 1], accentHex, 0.4, 0.2, accentHex, 1.3),
    makePart('Gold Logo Cap Left', 'cylinder', [-0.88, -0.44, 0], [0, 0, Math.PI / 2], [0.16, 0.04, 0.16], '#C9A84C', 0.96, 0.14),
    makePart('Gold Logo Cap Right', 'cylinder', [0.88, -0.44, 0], [0, 0, Math.PI / 2], [0.16, 0.04, 0.16], '#C9A84C', 0.96, 0.14),
    makePart('Driver Mesh Left', 'sphere', [-0.6, -0.44, 0], [0, 0, 0], [0.06, 0.22, 0.22], '#2A3446', 0.5, 0.5),
    makePart('Driver Mesh Right', 'sphere', [0.6, -0.44, 0], [0, 0, 0], [0.06, 0.22, 0.22], '#2A3446', 0.5, 0.5),
    makePart('Boom Mic Arm', 'cylinder', [-0.74, -0.68, 0.32], [1.18, 0, -0.18], [0.018, 0.62, 0.018], '#2F3A4F', 0.9, 0.24),
    makePart('Mic Capsule Tip', 'sphere', [-0.68, -0.82, 0.6], [0, 0, 0], [0.048, 0.048, 0.048], accentHex, 0.3, 0.2, accentHex, 1.1),
  ]

  return {
    name: 'AERO Studio Reference Cans',
    category: 'Audio · Spatial Hardware',
    description:
      'Anodized spring-steel arch with leather crown wrap, champagne-gold sliding yokes, machined aluminum earcups, acoustic rings, and studio boom mic.',
    dimensions: '176 × 205 × 88 mm',
    inferredIntent: 'Studio Headphones',
    confidence: 88,
    alternatives: ['VR Headset', 'Neckband Speaker'],
    parts,
  }
}

/**
 * Procedural metallic + glass 3D sculpture constructed directly from the user's
 * actual mid-air stroke geometry for any unrecognized freeform sketch.
 */
function buildProceduralSculpture(
  strokes: readonly StrokeData[],
  accentHex: string,
): Compiled3DModel {
  const parts: CompiledPart[] = [
    makePart('Gallery Obsidian Plinth', 'cylinder', [0, -1.08, 0], [0, 0, 0], [0.95, 0.12, 0.95], '#19202D', 0.6, 0.42),
    makePart('Plinth Trim Halo', 'torus', [0, -1.0, 0], [Math.PI / 2, 0, 0], [0.9, 0.9, 0.2], '#C9A84C', 0.94, 0.18),
  ]

  if (strokes.length === 0) {
    parts.push(
      makePart('Kinetic Core', 'torusKnot', [0, 0.05, 0], [0.4, 0.5, 0], [0.58, 0.58, 0.58], '#C9A84C', 0.96, 0.16),
      makePart('Glass Shell', 'sphere', [0, 0.05, 0], [0, 0, 0], [0.92, 0.92, 0.92], '#D8ECFF', 0.05, 0.04, '#000000', 0, 0.8),
      makePart('Emissive Orbit Ring', 'ring', [0, 0.05, 0], [Math.PI / 3, 0.4, 0], [1.1, 1.1, 1], accentHex, 0.2, 0.2, accentHex, 1.4),
    )
  } else {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const s of strokes) {
      for (const p of s.points) {
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
        if (p.z < minZ) minZ = p.z
        if (p.z > maxZ) maxZ = p.z
      }
    }
    const cx = (minX + maxX) * 0.5
    const cy = (minY + maxY) * 0.5
    const cz = (minZ + maxZ) * 0.5
    const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.5)
    const scaleFactor = 1.9 / span

    const maxParts = 26
    const allSegments: Array<{
      a: [number, number, number]
      b: [number, number, number]
      color: string
    }> = []

    for (const s of strokes) {
      const pts = s.points
      const stride = Math.max(1, Math.floor(pts.length / 6))
      for (let i = 0; i < pts.length - stride; i += stride) {
        const p0 = pts[i]
        const p1 = pts[Math.min(pts.length - 1, i + stride)]
        allSegments.push({
          a: [(p0.x - cx) * scaleFactor, (p0.y - cy) * scaleFactor + 0.08, (p0.z - cz) * scaleFactor],
          b: [(p1.x - cx) * scaleFactor, (p1.y - cy) * scaleFactor + 0.08, (p1.z - cz) * scaleFactor],
          color: s.color,
        })
      }
    }

    const segStride = Math.max(1, Math.ceil(allSegments.length / (maxParts - 4)))
    allSegments.forEach((seg, idx) => {
      if (idx % segStride !== 0 || parts.length >= maxParts - 2) return
      const dx = seg.b[0] - seg.a[0]
      const dy = seg.b[1] - seg.a[1]
      const dz = seg.b[2] - seg.a[2]
      const len = Math.max(0.14, Math.hypot(dx, dy, dz))
      const mx = (seg.a[0] + seg.b[0]) * 0.5
      const my = (seg.a[1] + seg.b[1]) * 0.5
      const mz = (seg.a[2] + seg.b[2]) * 0.5
      const rotZ = Math.atan2(-dx, dy)
      const rotX = Math.atan2(dz, Math.hypot(dx, dy))

      const isGlass = idx % 3 === 1
      parts.push(
        makePart(
          `Sculpt Strut ${parts.length - 1}`,
          'cylinder',
          [mx, my, mz],
          [rotX, 0, rotZ],
          [isGlass ? 0.085 : 0.06, len * 1.04, isGlass ? 0.085 : 0.06],
          isGlass ? '#DCEBFF' : idx % 2 === 0 ? '#C9A84C' : '#303A4D',
          isGlass ? 0.08 : 0.94,
          isGlass ? 0.05 : 0.2,
          isGlass ? '#000000' : seg.color,
          isGlass ? 0 : 0.28,
          isGlass ? 0.8 : 0,
        ),
        makePart(
          `Joint Node ${parts.length}`,
          'sphere',
          seg.a,
          [0, 0, 0],
          [0.09, 0.09, 0.09],
          idx % 4 === 0 ? seg.color : '#C9A84C',
          0.9,
          0.16,
          idx % 4 === 0 ? seg.color : '#000000',
          idx % 4 === 0 ? 1.1 : 0,
        ),
      )
    })

    parts.push(
      makePart('Framing Glass Ring', 'ring', [0, 0.08, -0.25], [0, 0, 0], [1.15, 1.15, 1], accentHex, 0.2, 0.2, accentHex, 0.65),
    )
  }

  return {
    name: 'Spatial Kinetic Sculpture',
    category: 'Generative · Freeform Art',
    description:
      'Procedural brushed-metal and frosted-glass sculpture directly synthesized from your exact mid-air stroke contours atop a champagne-trimmed plinth.',
    dimensions: '320 × 340 × 260 mm',
    inferredIntent: 'Spatial Sculpture',
    confidence: 74,
    alternatives: ['Quadcopter Drone', 'Sports Car'],
    parts,
  }
}

/**
 * 100% self-contained inline CSS + vanilla JS HTML preview (NO external Tailwind CDN script)
 * so the sandboxed UI iframe renders instantaneously inside the solid dark ResultDrawer.
 */
function buildFintechTelemetryUI(customTitle?: string): CompiledUI {
  const title = customTitle?.trim()
    ? customTitle.trim().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'AERO Telemetry Desk'

  const htmlPreview = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0; padding: 0; width: 100%; height: 100%;
        overflow-x: hidden; background: #07080B; color: #f4f4f5;
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif;
      }
      body { padding: 8px; }
      .card {
        width: 100%;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.09);
        background: linear-gradient(180deg, #10141d 0%, #090c12 100%);
        padding: 10px 11px;
      }
      .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
      .eyebrow { display: flex; align-items: center; gap: 6px; font-family: ui-monospace, monospace; font-size: 8.5px; letter-spacing: 0.14em; color: #94a3b8; text-transform: uppercase; }
      .dot { width: 6px; height: 6px; border-radius: 99px; background: #34d399; box-shadow: 0 0 8px #34d399; flex-shrink: 0; }
      .balance { margin-top: 2px; font-size: 18px; font-weight: 700; letter-spacing: -0.02em; color: #ffffff; }
      .delta { border-radius: 99px; border: 1px solid rgba(52,211,153,0.35); background: rgba(52,211,153,0.12); color: #6ee7b7; font-family: ui-monospace, monospace; font-size: 9px; font-weight: 600; padding: 2px 7px; white-space: nowrap; }
      .tabs { margin-top: 7px; display: flex; gap: 4px; background: rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.08); border-radius: 99px; padding: 2px; }
      .tf-btn { flex: 1; border: 0; border-radius: 99px; padding: 3px 0; font-family: ui-monospace, monospace; font-size: 8.5px; font-weight: 600; background: transparent; color: #94a3b8; cursor: pointer; }
      .tf-btn.active { background: rgba(0,240,255,0.2); color: #67e8f9; }
      .chart-box { margin-top: 7px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.32); padding: 6px; }
      svg { width: 100%; height: 50px; display: block; }
      .kpis { margin-top: 7px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
      .kpi { border-radius: 8px; border: 1px solid rgba(255,255,255,0.06); background: rgba(255,255,255,0.03); padding: 5px 6px; }
      .kpi-label { font-family: ui-monospace, monospace; font-size: 7.5px; color: #64748b; text-transform: uppercase; }
      .kpi-val { margin-top: 1px; font-family: ui-monospace, monospace; font-size: 10px; font-weight: 600; color: #f1f5f9; }
      .rows { margin-top: 6px; display: flex; flex-direction: column; gap: 3px; }
      .row { display: flex; justify-content: space-between; border-radius: 7px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.025); padding: 4px 7px; font-family: ui-monospace, monospace; font-size: 9px; }
      .pos { color: #6ee7b7; }
      .cyan { color: #67e8f9; }
      .neg { color: #fbbf24; }
      .cta { margin-top: 7px; width: 100%; border: 0; border-radius: 9px; padding: 7px; font-family: ui-monospace, monospace; font-size: 9px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #07080B; background: linear-gradient(90deg, #FF4D00, #C9A84C); cursor: pointer; }
      .cta:hover { filter: brightness(1.08); }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="top">
        <div style="min-width:0">
          <div class="eyebrow"><span class="dot"></span><span>${title}</span></div>
          <div id="balance" class="balance">$148,920.42</div>
        </div>
        <span id="delta" class="delta">+18.4%</span>
      </div>

      <div class="tabs">
        <button data-tf="1D" class="tf-btn">1D</button>
        <button data-tf="1W" class="tf-btn">1W</button>
        <button data-tf="1M" class="tf-btn active">1M</button>
        <button data-tf="1Y" class="tf-btn">1Y</button>
      </div>

      <div class="chart-box">
        <svg viewBox="0 0 280 76" preserveAspectRatio="none">
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#00F0FF" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#00F0FF" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 58 L280 58 M0 32 L280 32" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 3" stroke-width="1" />
          <path id="areaPath" d="M0,62 L35,54 L70,58 L105,40 L140,44 L175,28 L210,31 L245,16 L280,10 L280,76 L0,76 Z" fill="url(#area)" />
          <path id="linePath" d="M0,62 L35,54 L70,58 L105,40 L140,44 L175,28 L210,31 L245,16 L280,10" fill="none" stroke="#00F0FF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
          <circle id="tipDot" cx="280" cy="10" r="3.5" fill="#00F0FF" stroke="#07080B" stroke-width="2" />
        </svg>
      </div>

      <div class="kpis">
        <div class="kpi"><div class="kpi-label">Sharpe</div><div id="kpi1" class="kpi-val">2.84</div></div>
        <div class="kpi"><div class="kpi-label">Latency</div><div id="kpi2" class="kpi-val cyan">4.2ms</div></div>
        <div class="kpi"><div class="kpi-label">Win Rate</div><div id="kpi3" class="kpi-val pos">74.6%</div></div>
      </div>

      <div class="rows">
        <div class="row"><span>NVDA · PERP</span><span class="pos">+$2,410.00</span></div>
        <div class="row"><span>SOL · SPOT</span><span class="cyan">+$1,185.20</span></div>
        <div class="row"><span>BTC · HEDGE</span><span class="neg">-$312.40</span></div>
      </div>

      <button id="execBtn" class="cta">Execute Rebalance</button>
    </div>

    <script>
      const DATA = {
        '1D': { delta: '+2.4%', k1: '2.41', k2: '3.8ms', k3: '68.0%', pts: '0,52 35,48 70,54 105,38 140,42 175,34 210,28 245,32 280,20', y: 20 },
        '1W': { delta: '+6.9%', k1: '2.63', k2: '4.0ms', k3: '71.4%', pts: '0,58 35,50 70,45 105,49 140,36 175,30 210,33 245,20 280,15', y: 15 },
        '1M': { delta: '+18.4%', k1: '2.84', k2: '4.2ms', k3: '74.6%', pts: '0,62 35,54 70,58 105,40 140,44 175,28 210,31 245,16 280,10', y: 10 },
        '1Y': { delta: '+64.2%', k1: '3.18', k2: '4.5ms', k3: '78.2%', pts: '0,68 35,61 70,55 105,50 140,40 175,32 210,22 245,14 280,7', y: 7 },
      };
      document.querySelectorAll('.tf-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tf = btn.getAttribute('data-tf');
          const d = DATA[tf];
          if (!d) return;
          document.querySelectorAll('.tf-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById('delta').textContent = d.delta;
          document.getElementById('kpi1').textContent = d.k1;
          document.getElementById('kpi2').textContent = d.k2;
          document.getElementById('kpi3').textContent = d.k3;
          document.getElementById('linePath').setAttribute('d', 'M' + d.pts.replace(/ /g, ' L'));
          document.getElementById('areaPath').setAttribute('d', 'M' + d.pts.replace(/ /g, ' L') + ' L280,76 L0,76 Z');
          document.getElementById('tipDot').setAttribute('cy', String(d.y));
        });
      });
      document.getElementById('execBtn').addEventListener('click', (e) => {
        const el = e.currentTarget;
        el.textContent = 'REBALANCE QUEUED';
        setTimeout(() => (el.textContent = 'Execute Rebalance'), 1800);
      });
    </script>
  </body>
</html>`

  const reactCode = `import { useState } from 'react'

const TIMEFRAMES = {
  '1D': { delta: '+2.4%', sharpe: '2.41', latency: '3.8ms', winRate: '68.0%', path: 'M0,52 L35,48 L70,54 L105,38 L140,42 L175,34 L210,28 L245,32 L280,20', tipY: 20 },
  '1W': { delta: '+6.9%', sharpe: '2.63', latency: '4.0ms', winRate: '71.4%', path: 'M0,58 L35,50 L70,45 L105,49 L140,36 L175,30 L210,33 L245,20 L280,15', tipY: 15 },
  '1M': { delta: '+18.4%', sharpe: '2.84', latency: '4.2ms', winRate: '74.6%', path: 'M0,62 L35,54 L70,58 L105,40 L140,44 L175,28 L210,31 L245,16 L280,10', tipY: 10 },
  '1Y': { delta: '+64.2%', sharpe: '3.18', latency: '4.5ms', winRate: '78.2%', path: 'M0,68 L35,61 L70,55 L105,50 L140,40 L175,32 L210,22 L245,14 L280,7', tipY: 7 },
} as const

type Timeframe = keyof typeof TIMEFRAMES

export function FintechTelemetryCard() {
  const [tf, setTf] = useState<Timeframe>('1M')
  const [queued, setQueued] = useState(false)
  const data = TIMEFRAMES[tf]

  return (
    <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0B0D12] p-4 text-zinc-100 shadow-2xl">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">${title}</span>
          <div className="mt-1 text-2xl font-semibold">$148,920.42</div>
        </div>
        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">{data.delta}</span>
      </div>
      <div className="mt-3 flex gap-1 rounded-full border border-white/10 bg-black/40 p-0.5">
        {(Object.keys(TIMEFRAMES) as Timeframe[]).map((key) => (
          <button key={key} type="button" onClick={() => setTf(key)} className={\`flex-1 rounded-full py-1 font-mono text-[10px] font-semibold \${tf === key ? 'bg-cyan-400/20 text-cyan-300' : 'text-zinc-400'}\`}>{key}</button>
        ))}
      </div>
      <svg viewBox="0 0 280 76" className="mt-3 h-20 w-full">
        <path d={data.path} fill="none" stroke="#00F0FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="280" cy={data.tipY} r="3.5" fill="#00F0FF" />
      </svg>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-white/[0.03] p-2 font-mono"><div className="text-[8px] text-zinc-500">SHARPE</div><div className="text-xs">{data.sharpe}</div></div>
        <div className="rounded-lg bg-white/[0.03] p-2 font-mono"><div className="text-[8px] text-zinc-500">LATENCY</div><div className="text-xs text-cyan-300">{data.latency}</div></div>
        <div className="rounded-lg bg-white/[0.03] p-2 font-mono"><div className="text-[8px] text-zinc-500">WIN RATE</div><div className="text-xs text-emerald-300">{data.winRate}</div></div>
      </div>
      <button type="button" onClick={() => { setQueued(true); setTimeout(() => setQueued(false), 1800) }} className="mt-3 w-full rounded-xl bg-gradient-to-r from-[#FF4D00] to-[#C9A84C] py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#07080B] uppercase">
        {queued ? 'REBALANCE QUEUED' : 'Execute Rebalance'}
      </button>
    </div>
  )
}
`

  return {
    title,
    summary:
      'Self-contained dark-mode telemetry card with live timeframe switching (1D / 1W / 1M / 1Y), SVG equity curve, KPI grid, and trade feed.',
    htmlPreview,
    reactCode,
  }
}

export function generateLocalFallback3D(params: {
  strokes: readonly StrokeData[]
  summary: StrokeSummary
  hint: string
  demoId?: DemoPresetId | null
}): Compiled3DModel {
  const { strokes, summary, hint, demoId } = params
  const accent = summary.dominantColor || '#00F0FF'
  const lower = hint.toLowerCase()

  // 1. Explicit demo preset or keyword match across 8 bespoke industrial templates
  if (demoId === 'lamp' || /lamp|light|desk|shade|bauhaus|lantern/.test(lower)) {
    return buildLampModel(accent)
  }
  if (demoId === 'chronometer' || /watch|chrono|clock|tourbillon|timepiece|compass/.test(lower)) {
    return buildChronometerModel(accent)
  }
  if (/drone|quad|uav|helicopter|hovercraft|rotor/.test(lower)) {
    return buildAeroDroneModel(accent)
  }
  if (/car|coupe|sedan|suv|sports|racer|truck|hypercar|vehicle|auto/.test(lower)) {
    return buildSportsCarModel(accent)
  }
  if (/ship|boat|yacht|sail|vessel|trimaran|ferry/.test(lower)) {
    return buildShipModel(accent)
  }
  if (/rocket|shuttle|missile|spaceship|starship|orbital|launch/.test(lower)) {
    return buildRocketModel(accent)
  }
  if (/chair|stool|seat|throne|sofa|lounge|furniture/.test(lower)) {
    return buildChairModel(accent)
  }
  if (/headphone|earphone|headset|audio|cans|mic|speaker/.test(lower)) {
    return buildHeadphonesModel(accent)
  }

  // 2. Geometry-driven sketch intent inference (zero text hint needed!)
  if (summary.strokeCount >= 2) {
    if (summary.closedLoops >= 4 && summary.aspectRatio >= 0.85) {
      return buildAeroDroneModel(accent)
    }
    if (summary.closedLoops >= 2 && summary.aspectRatio >= 1.35 && summary.symmetry >= 0.45) {
      return buildSportsCarModel(accent)
    }
    if (summary.height > summary.width * 1.45 && summary.symmetry >= 0.55) {
      return buildRocketModel(accent)
    }
    if (summary.closedLoops >= 2 && summary.symmetry >= 0.7 && summary.aspectRatio <= 1.25) {
      return buildHeadphonesModel(accent)
    }
    if (summary.closedLoops === 1 && summary.aspectRatio >= 0.78 && summary.aspectRatio <= 1.28) {
      return buildChronometerModel(accent)
    }
    if (summary.height > summary.width * 1.15 && summary.symmetry < 0.55) {
      return buildLampModel(accent)
    }
  }

  // 3. Unknown freeform sketch -> bespoke procedural metallic/glass sculpture from user's strokes!
  return buildProceduralSculpture(strokes, accent)
}

export function generateLocalFallbackUI(hint: string): CompiledUI {
  return buildFintechTelemetryUI(hint)
}

export function generateLocalFallback(params: {
  mode: StudioMode
  strokes: readonly StrokeData[]
  summary: StrokeSummary
  hint: string
  demoId?: DemoPresetId | null
}): { model?: Compiled3DModel; ui?: CompiledUI } {
  if (params.mode === 'UI_WIREFRAME') {
    return { ui: generateLocalFallbackUI(params.hint) }
  }
  return { model: generateLocalFallback3D(params) }
}
