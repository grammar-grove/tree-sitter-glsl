#version 450
layout(location = 0) in vec3 normal;
// <- keyword
//                   ^ keyword.modifier
//                      ^ type

void main() {
  if (ready ^^ done) discard;
  //        ^ operator
  //                 ^ keyword
  gl_FragDepth = float(1);
  // <- variable.builtin
  //             ^ function
}
