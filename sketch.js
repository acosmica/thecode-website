
let colors;
let i = 0;
const Y_AXIS = 1;
const X_AXIS = 2;
let arcs = [];
let gradients = [];
let pos = [];

let maxArcs = 100;

function setup() {
  var myCanvas = createCanvas(windowWidth, windowHeight);
  myCanvas.parent("container");
  strokeCap(SQUARE);
  noFill();

  mouseX = width/2;
  mouseY = height/2;
    
  colors = [[color ('#fc1b3e'), color ('#ff9700')],
  [color ('#ff29f9'), color ('#6d10ff')],
  [color('#6d10ff'), color('#ff9700')],
  [color ('#ff29f9'), color ('#fc1b3e')],
  [color ('#6d10ff'), color ('#29ffc7')],
  [color ('#ff9700'), color ('#007548')]];
  
  for (let i=0; i<maxArcs; i++) {
    arcs[i] = int(random(1, 17));
    gradients[i] = getGradient();
    pos[i] = int(random(50)+3);
  }
  background(0);
}

function draw() {
  noStroke();
  fill(0, 10 *(sin(frameCount/10)+1.1));
  rect(0,0,width,height);
  
  stroke(255);
  strokeWeight(1.5);
  
  for (let i = 0; i < 16; i++) {
    push();
    translate(mouseX,mouseY);
    rotate((TWO_PI / 16) * i);
    line(-width*2, 0, width*2, 0);
    pop();
  }
  
  strokeWeight(40);
  for (let i=0; i<arcs.length; i++) {
    drawingContext.strokeStyle = gradients[i];
    myArc(arcs[i],pos[i]);
    if (random()<0.005) {
      arcs[i] = int(random(1, 17));
      gradients[i] = getGradient();
      pos[i] = int(random(50)+3);
    }
  }
}

function getGradient() {
  let gradient = drawingContext.createLinearGradient(0, 0, 0, 100);
  let colorchoose = int(random(0,6));
  gradient.addColorStop(0.0, colors[colorchoose][0]);
  gradient.addColorStop(1.0, colors[colorchoose][1]);
  return gradient;
}


function myArc(i, pos=1, size=40) {
  push();
  translate(mouseX, mouseY);
  rotate((PI / 8) * i);
  arc(0, 0, size+80*pos, size+80*pos, 0, (PI / 8));
  pop();
}

