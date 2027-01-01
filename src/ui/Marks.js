/** 实验切换器中的线描符号。文字始终保留，图标仅作视觉定位。 */
(function(CA){
  'use strict';
  const paths={
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    eca:'M12 3 2 21h20zM7 12h10l-5 9z',
    map:'M2 17 7 5l3 10 3-6 4 11 5-16',
    snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M6 19l1-4-4-1M21 10l-4-1 1-4',
    dla:'M3 20l8-8V3m0 12 9-9M5 18h9l3 3M7 16V9L3 6m8 4 4-4V2m1 8h5',
    rd:'M3 15q1-8 8-8t8-4M5 19q0-8 8-8t8-5M8 21q0-6 6-6t7-3M3 8q1-5 7-5m3 18q2-3 7-2',
    sand:'M2 19h20M4 16h16M6 13h12M8 10h8M10 7h4m-2-4v.5',
    brain:'M3 8h4v4H3zM3 14h4v4H3zM10 5h4v4h-4zM10 17h4v4h-4zM17 8h4v4h-4zM17 14h4v4h-4z',
    fish:'M2 12Q10 2 17 12L22 7v10l-5-5Q10 22 2 12ZM8 11v.3M12 8q-3 4 0 8',
    birds:'M2 6q6 1 9 9Q16 6 22 5 13 12 11 19 9 13 2 6Z',
    fire:'M10 3q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8ZM19 2v5m-2.5-2.5h5M18 16v6m-3-3h6',
    traffic:'M19 7a9 9 0 1 1-6-4m2 4h4V3M5 17a8 8 0 0 1 1-11M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    particles:'M3 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M11 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M17 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 10l4 4',
    lorenz:'M12 11C-3-12 2 24 12 14S23-3 21 13C20 24 6 4 6 11Q6 17 12 11Z',
    pendulum:'M5 3h7M8 3l6 7M14 14l-5 4M14 10a2 2 0 1 0 .1 0M8 17a2 2 0 1 0 .1 0M20 10q3 9-6 11',
    flow:'M2 9q6 0 9-4t8-1M2 14q8 0 12-5t8-1M3 19q10 0 14-5l4-1M15 21l4-3',
    magnet:'M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4ZM4 9h5m6 0h5',
    'random-walk':'M3 17h5v-6h5v5h5V6h3M3 15v4m15-16 3 3-3 3',
    'l-system':'M12 22V5m0 6L6 5M12 15l7-7M7 6H3m4 0V2m9 9V5m0 6h6',
    mobius:'M3 12C3 5 9 5 13 12S21 19 21 12 15 5 11 12 3 19 3 12ZM5 10Q7 8 10 12M14 12Q17 16 19 14',
    'network-bridge':'M6 6h12M6 6l6 12 6-12M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    'prime-spiral':'M11 13h3V9H8v8h10V5H4v16h17',
    walk:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
    museum:'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
    lab:'M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8'
  };
  CA.mark=key=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[key]);svg.append(path);
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.classList.add('mark');return svg;
  };
})(window.CA);
