import * as T from 'three'
import { shore, ground, Weather, lightX, lightS, river, valley } from '../sim/coast'
import { V, random, clamp, ease } from '../sim/common'

// Repeating value noise with mip maps. All sky, sand and water detail is built locally.
function noise() {
  const rand = random(324),
    data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < data.length; i++) data[i] = rand() * 256
  const tex = new T.DataTexture(data, 256, 256)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
const glsl = `
uniform sampler2D grain;
uniform float time;
uniform vec3 wind;
uniform float dusk;
varying vec3 vWorld;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fbm(vec2 p){
 mat2 m=mat2(1.62,-1.19,1.19,1.62);
 float f=.5*n(p); p=m*p; f+=.25*n(p);p=m*p;f+=.125*n(p);p=m*p;f+=.0625*n(p);p=m*p;f+=.03125*n(p);
 return f;
}
vec3 sunlight(){return normalize(vec3(-.524+.32*dusk,.166-.066*dusk,-1.));}
`
const skyMat = `
void main(){
 vec3 d=normalize(vWorld-cameraPosition);
 float h=max(0.,d.y);
 float glare=max(0.,dot(d,sunlight()));
 vec3 col=mix(vec3(.912,.93,.901),vec3(.178,.614,.886),1.-exp(-h*7.7));
 col=mix(col,vec3(.079,.41,.77),smoothstep(.26,1.,h));
 col+=vec3(1.,.72,.43)*(.072*pow(glare,9.)+.188*pow(glare,96.));
 {
 vec2 uv=d.xz/(h+.145)*3.45-(vec2(time*.016,time*.001)+.006*wind.xz-cameraPosition.xz*.0014);
 float density=fbm(uv+3.6);
 float cover=smoothstep(.499,.616,density)*smoothstep(.008,.113,h);
 vec3 clouds=mix(vec3(.69,.795,.886),vec3(1.,.994,.974),smoothstep(.43,.68,fbm(uv+vec2(3.74,3.55))));
 col=mix(col,clouds+vec3(.07,.029,0.)*glare,cover);
 col+=.026*smoothstep(.45,.72,fbm(uv*vec2(.87,3.8)));
 // Layered mountain silhouettes on the far side of the bay.
 vec2 bearing=normalize(d.xz);
 float coast=fbm(bearing*6.+32.);
 float ridgeline=.001+coast*.107+.012*n(bearing*112.);
 float islands=smoothstep(.28,.6,coast)*(1.-smoothstep(ridgeline-.001,ridgeline+.001,h));
 col=mix(col,vec3(.468,.695,.786),.53*islands*smoothstep(-.021,.065,d.y));
 }
 vec3 warm=mix(vec3(1.,.68,.46),vec3(.416,.54,.845),smoothstep(.0,.32,h));
 col=mix(col,warm,.56*dusk);
 col=mix(col,vec3(1.,.89,.696),.41*pow(glare,222.));
 col+=vec3(1.,.76,.47)*(.225*pow(glare,808.)+smoothstep(.99982,.99985,glare)*.76);
 gl_FragColor=vec4(col,1.);
}`
const waterMat = `
#include <common>
#include <shadowmap_pars_fragment>
varying float bank;
uniform sampler2D chop;
uniform vec2 center;
float windrow(vec2 p,vec2 along){
 // Sample along the local wind, keeping the noise anchored in world space.
 vec2 uv=p*vec2(.93,2.5);
 vec2 dx=along*vec2(.55,1.5);
 return .5*n(uv)+.25*(n(uv-dx)+n(uv+dx));
}
void main(){
 vec2 p=vWorld.xz;
 float inland=smoothstep(4600.,4730.,-p.y)*(1.-smoothstep(5140.,5290.,-p.y));
 float shoal=distance(p,vec2(${lightX}.,-${lightS}.))-50.;
 float depth=min(bank,shoal);
 float farD=distance(cameraPosition,vWorld);
 float fog=1.-exp(-farD*farD*.0000028);
 vec3 view=normalize(cameraPosition-vWorld);
 vec2 local=texture2D(chop,(p-center)/384.+.5).rg*9.-4.;
 float streak=smoothstep(.7,3.6,length(local));
 vec2 uv=p-vec2(time*.68,time*.178)-local*.263;
 float shallow=1.-smoothstep(5.,119.,depth+16.*(n(p*.091)-.5));
 float reef=fbm(p*.105+vec2(17.1));
 vec3 blue=mix(vec3(.043,.354,.553),vec3(.034,.555,.705),smoothstep(.27,.82,reef));
 vec3 col=mix(blue,mix(vec3(.018,.68,.72),vec3(.39,.91,.826),reef),shallow);
 float rip=texture2D(grain,uv*vec2(.045,.13)).b;
 float swell=n(uv*.071)*6.+n(uv*.142+2.)*4.;
 float phase=uv.x*1.48+uv.y*.45+n(uv*.38)*4.+swell+streak*n(uv*.225);
 float wave=(.62*sin(phase)+.38*sin(uv.y*1.61-uv.x*.65+.37*swell))*(1.-smoothstep(76.,286.,farD));
 float middle=(n(uv*vec2(.083,.23))-.5)*.16;
 float detail=1.-smoothstep(84.,395.,farD);
 float slope=n(uv*vec2(.72,2.71))+n((uv+time*.25)*vec2(1.55,5.2))-.99;
 // Dark, rough patches and pale windrows on open water. Two overlapping
 // two-second drifts keep the foam aligned to the local surface wind
 // without stretching the texture over a long run.
 float roughness=smoothstep(1.4,4.8,length(local))*detail*(1.-inland);
 vec2 along=local/max(.01,length(local));
 float age=fract(time*.5);
 vec2 a=p-local*(age*2.-1.);
 vec2 b=p-local*(fract(age+.5)*2.-1.);
 float rows=mix(windrow(b,along),windrow(a,along),1.-abs(2.*age-1.));
 slope*=1.+.55*roughness;
 col*=1.-.13*roughness;
 vec3 norm=normalize(vec3(.124*slope+.075*wave+middle,1.,(rip-.5)*.24+.11*wave+middle));
 norm=mix(vec3(0.,1.,0.),norm,.17+.83*detail);
 float spec=max(dot(norm,normalize(view+sunlight())),0.);
 float fres=pow(1.-max(.0,dot(view,norm)),3.);
 col+=(.057*slope+.039*wave)*detail;
 col=mix(col,vec3(.55,.836,.96),fres*.59);
 col=mix(col,vec3(.209,.389,.578)+.09*reef,dusk*.39);
 col+=vec3(1.,.94-.16*dusk,.73-.33*dusk)*(pow(spec,90.)*.116+1.16*pow(spec,680.))*(.4+.6*detail);
 float froth=fbm(p*1.76-vec2(time*.6,time*.31));
 float line=depth+6.05*reef+froth*1.58+time*2.3+n(p*.35)*.43;
 float rollers=pow(.5+.5*cos(line*.65),5.)*(1.-smoothstep(3.,39.,depth));
 float foam=smoothstep(.74,1.13,froth+rollers*.81+.68*(1.-smoothstep(.1,4.8,depth)));
 foam+=.7*smoothstep(.73,.88,froth+wave*.10+streak*.033);
 foam+=.65*roughness*smoothstep(.68,.89,rows+.07*wave);
 col=mix(col,vec3(.094,.45,.458)+.23*reef+.045*slope,inland*.73);
 col=mix(col,vec3(.93,1.,.998),clamp(foam*(1.-.84*inland),0.,1.));
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  DirectionalLightShadow sun=directionalLightShadows[0];
  float shade=getShadow(directionalShadowMap[0],sun.shadowMapSize,sun.shadowIntensity,sun.shadowBias,sun.shadowRadius,vDirectionalShadowCoord[0]);
  col*=mix(vec3(.56,.72,.81),vec3(1.),shade);
 #endif
 col=mix(col,mix(vec3(.84,.90,.917),vec3(.937,.76,.625),dusk),fog);
 float opacity=mix(.53,1.,smoothstep(0.,18.,depth));
 gl_FragColor=vec4(col,mix(opacity,1.,clamp(foam+fres+.45*inland,0.,1.)));
}`
const landMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
function land(s0: number) {
  const high = s0 <= 0 && s0 >= -100
  const positions: number[] = [],
    colors: number[] = [],
    tri: number[] = [],
    c = new T.Color(),
    tmp = new T.Color()
  const cols = [
    -330, -258, -230, -216, -205, -192, -184, -169, -160, -149, -138, -123, -114, -98, -80, -68, -55, -45,
    -35, -27, -18, -11, -6, -3, -1, 0, 1, 2, 3, 4, 6, 8, 11, 14, 18, 23, 29, 37, 44, 51, 54, 58, 61, 67, 72,
    79, 84, 91, 96, 102, 110, 120, 134, 153, 173, 196, 230, 280, 350, 434, 563, 740, 1024,
  ]
  if (high) {
    cols.splice(cols.indexOf(-11), cols.indexOf(61) - cols.indexOf(-11))
    for (let i = -11; i < 61; i += 0.8) cols.push(i)
    cols.sort((a, b) => a - b)
  }
  const gorge = s0 >= 4600 && s0 < 5300
  if (gorge) {
    for (let i = -127; i < 36; i += 3) if (!cols.includes(i)) cols.push(i)
    cols.sort((a, b) => a - b)
  }
  const rows = high ? 134 : gorge ? 49 : 34
  for (let j = 0; j <= rows; j++) {
    const s = s0 + (j * 100) / rows,
      x0 = shore(s)
    for (let i = 0; i < cols.length; i++) {
      const d = cols[i],
        x = x0 + d,
        y = ground(x, s, d)
      const id = positions.length / 3
      const rand = Math.sin(x * 57.142 + s * 0.946) * 0.5 + 0.5
      positions.push(x, y, -s)
      c.set(0xe3aa77).lerp(tmp.set(0xffe6b1), ease(0, 6, d))
      if (d > 54 || (d < -100 && y > 4))
        c.set(d < 124 ? 0x88a64e : 0x55884f).multiplyScalar(0.65 + 0.39 * rand)
      if ((y > 2 && d < 54) || (d < -113 && y > 16) || (d > 124 && rand < 0.19)) {
        c.set(0x98715e).lerp(tmp.set(0xf2cc98), rand * 0.8 + 0.15)
        if (y > 57 && Math.sin(s * 0.1) + rand > 0.8) c.set(0x638a40)
      }
      if (gorge && valley(s) > 0.24) {
        if (d > -121 && d < 27)
          c.set(0x76a75b)
            .lerp(tmp.set(0x426f48), 0.4 + 0.31 * Math.sin(x * 0.27 + s * 0.034))
            .lerp(tmp.set(0xe7c990), 1 - ease(0.1, 3, y))
        if (y > 23) c.set(0x788955).lerp(tmp.set(0x2e5740), 0.37 + 0.3 * rand)
      }
      if (y > 4 && s > 3980 && s < 4600 && d < 28) {
        c.set(0x945e48).lerp(
          tmp.set(0xf1bb80),
          clamp(0.41 + rand * 0.36 + 0.28 * Math.sin(y * 0.47 + s * 0.018)),
        )
        if (d > 16) c.lerp(tmp.set(0x5a8941), ease(16, 25, d))
      }
      c.multiplyScalar(0.96 + 0.08 * rand).toArray(colors, id * 3)
      if (i && j) tri.push(id - cols.length - 1, id - cols.length, id, id - cols.length - 1, id, id - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(tri)
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, landMaterial)
  mesh.receiveShadow = true
  return mesh
}
function ocean(s0: number, mat: T.ShaderMaterial) {
  const pos: number[] = [],
    dist: number[] = [],
    tri: number[] = []
  for (let j = 0; j <= 25; j++) {
    const s = s0 + j * 4,
      x = shore(s)
    // Adjacent patches share every vertex along the moving waterline.
    const edge = [
      -3600,
      lightX - 82,
      lightX - 57,
      lightX - 24,
      lightX + 20,
      lightX + 67,
      x - 340,
      x - 145,
      x + river(s) - 30,
      x + river(s),
      x + river(s) + 10,
      x - 14,
      x - 6,
      x - 3,
      x,
      x + 3,
      x + 8,
      x + 600,
    ]
    edge.sort((a, b) => a - b)
    for (let k = 0; k < edge.length; k++) {
      const xx = edge[k],
        i = pos.length / 3
      pos.push(xx, 0, -s)
      dist.push(valley(s) > 0.45 ? 15 - Math.abs(xx - x - river(s)) : x - xx)
      if (k && j) {
        tri.push(i - edge.length - 1, i - edge.length, i, i - edge.length - 1, i, i - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('depthToLand', new T.Float32BufferAttribute(dist, 1))
  geo.setIndex(tri)
  const patch = new T.Mesh(geo, mat)
  patch.receiveShadow = true
  return patch
}
function chop(data: Uint8Array<ArrayBuffer>) {
  const tex = new T.DataTexture(data, 32, 32)
  tex.magFilter = tex.minFilter = T.LinearFilter
  return tex
}
const waterPoint = new V(),
  gust = new V()
export class Sea {
  private lastWind = -10
  private readonly windMap = new Uint8Array(32 * 32 * 4)
  uniforms = {
    grain: { value: noise() },
    chop: { value: chop(this.windMap) },
    center: { value: new T.Vector2() },
    time: { value: 0 },
    wind: { value: new V() },
    dusk: { value: 0 },
  }
  sky = new T.Mesh(
    new T.SphereGeometry(1930, 32, 18),
    new T.ShaderMaterial({
      uniforms: this.uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vWorld;
  void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: glsl + skyMat,
    }),
  )
  water = new T.ShaderMaterial({
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...this.uniforms },
    side: T.DoubleSide,
    transparent: true,
    lights: true,
    forceSinglePass: true,
    vertexShader: `
 #include <shadowmap_pars_vertex>
 attribute float depthToLand; varying float bank; varying vec3 vWorld; uniform float time;
 void main(){
  bank=depthToLand;vWorld=position;
  vWorld.y+=.116*sin(time*1.53+position.z*.17+bank*.57)*(1.-smoothstep(8.,65.,bank))+.122;
  vec4 worldPosition=vec4(vWorld,1.);
  #include <shadowmap_vertex>
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vWorld,1.);
 }`,
    fragmentShader: glsl + waterMat,
  })
  blocks = new Map<number, T.Mesh[]>()
  constructor(public scene: T.Scene) {
    this.sky.renderOrder = -20
    scene.add(this.sky)
    scene.fog = new T.FogExp2(0xd7e8f0, 0.00156)
    landMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.grain = this.uniforms.grain
      shader.vertexShader =
        'varying vec3 groundPos;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngroundPos=position;')
      shader.fragmentShader =
        'varying vec3 groundPos; uniform sampler2D grain;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec2 p=groundPos.xz+groundPos.y*.4;
   diffuseColor.rgb*=.768+.21*texture2D(grain,p*.002).b+.15*texture2D(grain,p*.019).r+.088*texture2D(grain,p*.27).g;
   float coast=smoothstep(.08,.54,groundPos.y);
   diffuseColor.rgb=mix(vec3(.46,.32,.21),diffuseColor.rgb,.38+.62*coast);
   if(groundPos.y>4.){
    float grainLayer=texture2D(grain,vec2((p.x+p.y)*.32,groundPos.y*2.45)/256.).r;
    diffuseColor.rgb*=.84+.32*grainLayer;
   }`,
        )
    }
  }
  draw(camera: T.Camera, t: number, weather: Weather) {
    this.uniforms.time.value = t
    this.uniforms.dusk.value = ease(5200, 7180, -camera.position.z)
    if (t < this.lastWind || t - this.lastWind > 0.09) {
      this.lastWind = t
      const { center, chop } = this.uniforms
      center.value.set(Math.round(camera.position.x / 12) * 12, Math.round(camera.position.z / 12) * 12)
      const data = this.windMap
      for (let i = 0; i < 1024; i++) {
        const px = center.value.x + ((i % 32) - 15.5) * 12,
          pz = center.value.y + ((i >> 5) - 15.5) * 12
        weather.sample(waterPoint.set(px, 0.25, pz), t, gust)
        data[i * 4] = clamp((gust.x + 4) / 9) * 255
        data[i * 4 + 1] = clamp((gust.z + 4) / 9) * 255
      }
      chop.value.needsUpdate = true
    }
    weather.sample(camera.position, t, this.uniforms.wind.value)
    this.sky.position.copy(camera.position)
    const center = Math.floor(-camera.position.z / 100)
    for (const [id, group] of this.blocks)
      if (Math.abs(center - id) > 15) {
        for (const m of group) {
          m.removeFromParent()
          m.geometry.dispose()
        }
        this.blocks.delete(id)
      }
    for (let id = center - 15; id <= center + 15; id++) {
      if (this.blocks.has(id)) continue
      const pair = [land(id * 100), ocean(id * 100, this.water)]
      this.scene.add(...pair)
      this.blocks.set(id, pair)
    }
  }
}
