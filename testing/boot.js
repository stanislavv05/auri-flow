await window.flowReady;
return JSON.stringify([document.querySelector('#root')?.textContent?.slice(0,200),typeof act,typeof toast,document.title,document.querySelector("main")?.className])
