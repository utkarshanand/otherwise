const specimen=document.querySelector('.specimen');specimen.querySelector('button').addEventListener('click',()=>{specimen.dataset.state=String((Number(specimen.dataset.state)+1)%3)});
