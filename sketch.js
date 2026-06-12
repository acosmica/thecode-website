
// based on
// https://openprocessing.org/sketch/1755018
// enhanced with mouse-driven swirl + displacement so motion disturbs the fluid

var gl, noctaves, c;
var smoothMx = 0, smoothMy = 0;
var prevMx = 0, prevMy = 0;
var velX = 0, velY = 0;
var smoothVelX = 0, smoothVelY = 0;
var speed = 0;

function setup() {
  var myCanvas = createCanvas(windowWidth, windowHeight, WEBGL);
  myCanvas.parent("container");
  gl = this.canvas.getContext('webgl');
  gl.disable(gl.DEPTH_TEST);
  noctaves = 3;
  c = [];
  initc();
  test = new p5.Shader(this._renderer, vert, frag);
  shader(test);
  smoothMx = windowWidth / 2;
  smoothMy = windowHeight / 2;
  prevMx = smoothMx;
  prevMy = smoothMy;
}

function initc() {
  for (var i = 0; i < 22; i++) {
    c[i] = random(-5, 2);
  }
}

function draw() {
  // Smooth the raw mouse, then derive velocity from smoothed positions
  smoothMx = lerp(smoothMx, mouseX, 0.18);
  smoothMy = lerp(smoothMy, mouseY, 0.18);

  velX = smoothMx - prevMx;
  velY = smoothMy - prevMy;
  prevMx = smoothMx;
  prevMy = smoothMy;

  // Smooth velocity itself for fluid-like inertia
  smoothVelX = lerp(smoothVelX, velX, 0.25);
  smoothVelY = lerp(smoothVelY, velY, 0.25);
  speed = sqrt(smoothVelX * smoothVelX + smoothVelY * smoothVelY);

  test.setUniform("iResolution", [width, height]);
  test.setUniform("iTime", millis() * 0.009);
  test.setUniform('iMouse', [smoothMx, smoothMy]);
  test.setUniform('iMouseVel', [smoothVelX, smoothVelY]);
  test.setUniform('iMouseSpeed', speed);
  test.setUniform("noctaves", noctaves);
  test.setUniform("c", c);
  shader(test);
  box(width);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

var frag = `
#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 iResolution;
uniform vec2 iMouse;
uniform vec2 iMouseVel;
uniform float iMouseSpeed;
uniform float iTime;
uniform int noctaves;
uniform float c[22];

float noise( in vec2 x )
{
  return sin(0.2*x.x)*sin(0.5*x.y);
}

const mat2 rot = mat2( 0.7,  0.8, -0.6,  0.2 );
float fbm ( in vec2 _st) {
    float v = 0.1;
    float a = 0.6;
    vec2 shift = 10.0*vec2(c[11],c[12]);
    for (int i = 0; i < 12; ++i) {//noprotect
    if(i>=noctaves)break;
        v += a * noise(_st);
        _st = rot*_st* 2.0 + shift;
        a *= 0.6;
    }
    return v;
}

void main() {
    // Normalized mouse 0..1 and st-coord version
    vec2 mouseN = iMouse / iResolution;
    vec2 st = (-iResolution.xy + 2.0 * gl_FragCoord.xy) / iResolution.y;
    vec2 mst = (-iResolution.xy + 2.0 * iMouse) / iResolution.y;

    // ---- mouse-driven swirl + push around cursor ----
    vec2 toMouse = st - mst;
    float dist = length(toMouse);
    float falloff = exp(-dist * 1.6);
    // velocity in st-space (px velocity scaled by 2/height)
    vec2 vst = iMouseVel * (2.0 / iResolution.y);
    float speedN = clamp(iMouseSpeed * (2.0 / iResolution.y), 0.0, 4.0);
    // swirl angle grows with mouse speed and falls off with distance
    float angle = falloff * (0.6 + speedN * 2.2);
    float ca = cos(angle), sa = sin(angle);
    mat2 swirl = mat2(ca, -sa, sa, ca);
    vec2 swirled = mst + swirl * toMouse;
    // additional push in the direction of motion
    swirled -= vst * falloff * 3.0;
    st = swirled;

    vec3 color = vec3(0.);
    vec2 q = vec2(7);
    q.x = fbm( st+vec2(c[0],c[1]*.001*iTime) );
    q.y = fbm( st+vec2(c[2],c[3]) );
    vec2 r = vec2(0.);

    r.x = fbm( st + (4.0*mouseN.x+0.4)*q + vec2(c[5],c[6]) );
    r.y = fbm( st + (5.0*mouseN.y+0.5)*q*sin(.01*iTime) + vec2(c[8]*.05*iTime,c[9]) );
    float f = fbm(st + c[10]*(r + length(q)));
    color = smoothstep(vec3(255,120,10),vec3(25,0,25),color);
    color = mix(color,vec3(2,.105*(40.0+cos(1.8+.2*iTime)),10),r.y+length(q));

    color *= (1.5*f*f*f + 1.8*f*f + 1.7*f);
    color *= .4*vec3(1.8 + r.x, 0.7 + q);

    // subtle brightness pulse where mouse interacts strongly
    color += falloff * speedN * 0.15;

    gl_FragColor = vec4(color, 1.);
}

`
var vert = `
//standard vertex shader
#ifdef GL_ES
      precision highp float;
    #endif
    #extension GL_OES_standard_derivatives : enable
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aTexCoord;
    attribute vec4 aVertexColor;

    varying vec3 var_vertPos;
    varying vec4 var_vertCol;
    varying vec3 var_vertNormal;
    varying vec2 var_vertTexCoord;

    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform mat3 uNormalMatrix;

    void main() {
      gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);

      var_vertPos      = aPosition;
      var_vertCol      = aVertexColor;
      var_vertNormal   = aNormal;
      var_vertTexCoord = aTexCoord;
    }
`;
