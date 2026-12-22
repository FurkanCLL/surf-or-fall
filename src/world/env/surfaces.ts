import { Material, type MeshLambertMaterial, type Texture } from 'three'
import type { Course } from '../../game/types'
import type { GraphicsConfig, Palette, SurfaceFinishSpec } from '../types'
import { applyStorybookLighting } from './lighting'

const desertFragment = `
      float strata=pos.y*.64+coarse*2.7+.09*(pos.x+pos.z)+fine*.18;
      float layer=.5+.5*cos(strata*6.283);
      float exposed=smoothstep(.02,.19,color.r-color.b)*(1.-smoothstep(.2,.8,abs(normalize(cross(dFdx(pos),dFdy(pos))).y)));
      color*=1.+exposed*(.14*layer-.08+.17*(coarse-.5));
      color+=exposed*vec3(.052,.026,.013)*pow(layer,7.);
    `

export interface SurfaceFinishPreset {
  key: string
  fragment: string
  emissive?: string
}

// Reusable GLSL surface finish presets keyed by name.
export const surfaceFinishes: Record<string, SurfaceFinishPreset> = {
  desert: {
    key: 'desert',
    fragment: desertFragment,
  },
  volcanic: {
    key: 'basalt',
    fragment: desertFragment,
    emissive: `totalEmissiveRadiance+=vec3(.85,.055,.006)*exp(-abs(pos.y)*.132)*(.32+coarse);`,
  },
  alpine: {
    key: 'alpine',
    fragment: `
      float snow=smoothstep(.44,.8,color.b);
      color=mix(color*vec3(.89,.94,1.),color*vec3(1.,1.,1.04),snow);
      color+=snow*vec3(.082,.117,.14)*smoothstep(.55,.78,fine);
      color*=1.+(1.-snow)*.25*(coarse-.5);
    `,
  },
  aurora: {
    key: 'aurora',
    fragment: `
      float glacier=smoothstep(.12,.42,color.b-color.r);
      float vein=abs(fract(pos.y*.106+coarse*.84+pos.x*.036+pos.z*.07)-.5);
      color+=glacier*vec3(.06,.32,.38)*(1.-smoothstep(.008,.045,vein));
      color*=1.+.33*(coarse-.5);
    `,
  },
  coast: {
    key: 'coast',
    fragment: `
      float green=smoothstep(.01,.19,color.g-color.r);
      // A broken bedding plane in the cliff face, cut by pale mineral veins.
      float rock=(1.-green)*(1.-smoothstep(.15,.55,abs(color.r-color.b)));
      float fault=pos.y*.53+pos.x*.059+pos.z*.08+coarse*.78;
      float beds=smoothstep(.52,.98,cos(fault*3.1))*.24+sin(fault*.75)*.14;
      color*=1.+rock*(beds+fine*.19-.12);
      color*=1.+.36*green*(fine-.5);
      color+=green*vec3(.09,.12,.021)*smoothstep(.56,.85,coarse);
      color+=vec3(.01,.066,.074)*exp(-abs(pos.y-1.6)*.32);
    `,
  },
  sakura: {
    key: 'sakura',
    fragment: `
      float petal=smoothstep(.24,.57,color.r-color.g)*smoothstep(.13,.44,color.b);
      color+=petal*vec3(.3,.15,.22)*smoothstep(.58,.8,fine);
      color*=1.+.3*(coarse-.5);
    `,
  },
  city: {
    key: 'city',
    fragment: `
      float lintel=abs(fract(pos.y*.22)-.5);
      color*=.9+.22*smoothstep(.01,.062,lintel);
      color+=vec3(.017,.011,.036)*fine;
    `,
  },
  meadow: {
    key: 'meadow',
    fragment: `
      // Wind-combed golden wheat grain, sunlit field furrows and mossy riverbanks.
      float goldField=smoothstep(.08,.30,color.r-color.b)*smoothstep(.04,.24,color.g-color.b);
      float grassField=smoothstep(.03,.18,color.g-color.r);
      float comb=sin(pos.x*.55+pos.z*.22+coarse*7.2)*.5+.5;
      float ripple=sin(pos.x*1.4-pos.z*.65+fine*4.5)*.5+.5;
      color*=1.+goldField*(.16*comb+.08*ripple-.10+.20*(fine-.5));
      color+=goldField*vec3(.07,.05,.01)*smoothstep(.55,.88,coarse);
      color*=1.+grassField*(.22*(fine-.5)+.14*(coarse-.5));
      float stoneFace=(1.-goldField)*(1.-grassField)*smoothstep(.35,.8,color.r)*smoothstep(.3,.78,color.b);
      float masonry=abs(fract(pos.y*.38+coarse*.10)-.5);
      color*=1.-stoneFace*(1.-smoothstep(.02,.07,masonry))*.16;
      float wetBank=exp(-max(0.,pos.y)*.58);
      color=mix(color,color*vec3(.68,.78,.62),wetBank*.48);
      color*=1.+.16*(coarse-.5);
    `,
  },
  paper: {
    key: 'paper',
    fragment: `
      // Fine cotton-rag pulp texture and crisp deckled fold highlights.
      float fiberA=texture2D(surfaceNoise,pos.xz*.035+pos.y*.021).r;
      float fiberB=texture2D(surfaceNoise,pos.xy*.042-pos.z*.019).r;
      float pulp=(fiberA+fiberB)*.5-.5;
      color*=1.+.16*pulp+.08*(coarse-.5);
      vec3 nrm=normalize(cross(dFdx(pos),dFdy(pos)));
      float flatTop=smoothstep(.65,.95,abs(nrm.y));
      color+=vec3(.025,.02,.015)*flatTop*(.5+pulp);
    `,
  },
}

export interface SurfaceFinishContext {
  palette?: Palette
  graphics?: GraphicsConfig
}

// Sample in world metres so a seam crosses adjacent faces at the same height.
// Use the sky's existing noise texture and let Three handle shadows and fog.
export function applySurfaceFinish(
  material: MeshLambertMaterial,
  finish: SurfaceFinishSpec | null | undefined,
  course: Course,
  grain: Texture,
  onDispose?: (fn: () => void) => void,
  context?: SurfaceFinishContext,
) {
  if (typeof finish === 'function') {
    finish(material, course, grain, onDispose)
    if (
      context?.palette &&
      material.userData.storybook === undefined &&
      material.onBeforeCompile === Material.prototype.onBeforeCompile
    ) {
      applyStorybookLighting(material, { palette: context.palette, graphics: context.graphics })
    }
    return
  }
  const spec = typeof finish === 'string' ? surfaceFinishes[finish] : finish ?? undefined
  if (context?.palette) {
    applyStorybookLighting(material, {
      palette: context.palette,
      graphics: context.graphics,
      surfaceKey: spec?.key,
      surfaceFragment: spec?.fragment,
      surfaceEmissive: spec?.emissive,
      grain,
    })
    return
  }
  if (!spec || !spec.fragment) return
  material.customProgramCacheKey = () => spec.key
  material.onBeforeCompile = shader => {
    shader.uniforms.surfaceNoise = { value: grain }
    shader.vertexShader = 'varying vec3 landscapePoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlandscapePoint=position;')
    shader.fragmentShader = 'varying vec3 landscapePoint; uniform sampler2D surfaceNoise;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      {
        vec3 pos=landscapePoint;
        vec2 uvRock=pos.xz+pos.y*vec2(.31,.85);
        float coarse=texture2D(surfaceNoise,uvRock*.00087).r;
        float fine=texture2D(surfaceNoise,uvRock*.008).r;
        vec3 color=diffuseColor.rgb;
        ${spec.fragment}
        float nearView=1.-smoothstep(38.,176.,length(pos-cameraPosition));
        color*=1.+.105*(fine-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,color,nearView);
        ${spec.emissive ?? ''}
      }`)
  }
}
