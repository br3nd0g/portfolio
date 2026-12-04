const projectButtonIDS = ['websites', 'data_science_and_scripts', 'fun_things']
let currentProjectType = "websites";
let projectsJson;
let currentProjectIndex = 0;
let currentProject;

let canSwitchProjectType = true;

const projectsCarousel = document.getElementById("projectsCarousel");

let projectImagePath = "./images/projectImages/";

function createElementFromHTML(htmlString) {
    const template = document.createElement('template');
    template.innerHTML = htmlString.trim(); // Remove whitespace
    return template.content.firstChild;
}

function loadProjects() {

    return new Promise(function (resolve, reject) {
        fetch('./projects.json')
        .then((response) => response.json())
        .then((json) => {resolve(json)});
    });
}

function setupProjects() {
    loadProjects().then((json) => {

        projectsJson = json;
        // console.log(projectsJson);

        addInitialProject(true);
    });

    addProjectButtons();
}

function addInitialProject(isFirstProjectType){

    // get project json
    currentProject = projectsJson[currentProjectType][currentProjectIndex];

    // create html for project card
    const htmlToFill = createCard(currentProject.title, currentProject.description, currentProject.github, currentProject.liveLink, currentProject.image, currentProject.date);
    const newElement = createElementFromHTML(htmlToFill);

    const referenceChild = projectsCarousel.children[0];
    projectsCarousel.insertBefore(newElement, referenceChild.nextSibling);

    // position the image correctly as soon as it has loaded
    watchProjectImages(newElement);
    requestImageUpdate();

    if(isFirstProjectType){
        // add functionality to carousel arrows
        enableSwitchButtons();
    }

    addPressableListeners();

    projectDotsSetup();
}

function createProjectElement() {

    // get project json
    currentProject = projectsJson[currentProjectType][currentProjectIndex];

    // create html for project card
    const htmlToFill = createCard(currentProject.title, currentProject.description, currentProject.github, currentProject.liveLink, currentProject.image, currentProject.date);
    const newElement = createElementFromHTML(htmlToFill);

    return newElement;
}

function preloadImage(src){
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = src;
    });
}

function addPressableListeners(){
    document.querySelectorAll(".websiteLink, .githubLink").forEach((item) => {
        item.addEventListener("mouseover", () => cursor.classList.add("pressable"));
        item.addEventListener("mouseleave", () => cursor.classList.remove("pressable"));
    });
}

function switchProject(event){
    slideToProject(event.target.id.replace('arrow', '').toLowerCase());
}

// direction is "left" or "right" (used by the arrow buttons and by swiping)
async function slideToProject(direction){

    canSwitchProjectType = false;

    disableSwitchButtons();

    if(direction === "left"){
        currentProjectIndex--;
        if(currentProjectIndex < 0){
            currentProjectIndex = projectsJson[currentProjectType].length - 1;
        }
    }else if(direction === "right"){
        currentProjectIndex++;
        if(currentProjectIndex >= projectsJson[currentProjectType].length){
            currentProjectIndex = 0;
        }
    }

    switchActiveDot();

    const previousProjectElement = document.getElementsByClassName("project")[0];
    const newElement = createProjectElement();

    // make sure the new image is loaded BEFORE it slides in, so it never pops/jumps
    await preloadImage(projectImagePath + currentProject.image);

    // positioning new element over previous element
    const prevRect = previousProjectElement.getBoundingClientRect();
    const carouselRect = projectsCarousel.getBoundingClientRect();
    newElement.style.position = "absolute";
    newElement.style.top = `${prevRect.top - carouselRect.top}px`;
    newElement.style.left = `${prevRect.left - carouselRect.left}px`;

    projectsCarousel.appendChild(newElement);

    // set the image's scroll position synchronously, before the first paint
    updateProjectImages();
    watchProjectImages(newElement); // fallback in case the image wasn't ready yet

    if(direction === "left"){
        previousProjectElement.classList.add("slideOffRight");
        newElement.classList.add("slideInFromLeft");
    }else if(direction === "right"){
        previousProjectElement.classList.add("slideOffLeft");
        newElement.classList.add("slideInFromRight");
    }

    previousProjectElement.addEventListener('animationend', (e) => {
        if(e.target !== previousProjectElement) return;

        previousProjectElement.remove();

        // reuse the SAME element (no clone) so the image keeps its position
        newElement.classList.remove("slideInFromLeft", "slideInFromRight");
        newElement.style.position = "";
        newElement.style.top = "";
        newElement.style.left = "";

        // arrowLeft, project, arrowRight
        projectsCarousel.insertBefore(newElement, document.getElementById("arrowRight"));

        updateProjectImages();
        addPressableListeners();
        enableSwitchButtons();
        canSwitchProjectType = true;
    });
}

function addProjectButtons(){

    let buttons = []

    projectButtonIDS.forEach(id => {
        const button = document.getElementById(id);
        if (button) {
            buttons.push(button);
        }
    });

    buttons.forEach(button => {
        button.onclick = (event) => switchProjects(event);
    });
}

function switchProjects(event) {

    if(!canSwitchProjectType) return;

    document.querySelectorAll(".projectOption").forEach(projectOption => {
        projectOption.classList.remove("selectedProjectOption");
    });

    event.target.classList.add("selectedProjectOption");
    const buttonId = event.target.id;

    currentProjectType = buttonId;

    currentProjectIndex = 0; // reset to first project of the new type

    const previousProjectElement = document.getElementsByClassName("project")[0];
    previousProjectElement.remove();

    addInitialProject(false);
}

function createCard(title, description, githubLink, liveLink, imageName, date) {

    let html;

    if(liveLink){
        html = `
            <div class="project">
                <div class="projectLeft">

                    <h3 class="projectTitle">${title}</h3>
                    <p class="projectDescription">${description}</p>
                    <p class="projectDate">${date}</p>

                    <div class="projectLinks">
                        <a class="githubLink" target="_blank" href="${githubLink}"><img src="./images/gitIcon.png"></img></a>
                        <a class="websiteLink" target="_blank" href="${liveLink}"><img src="./images/linkIcon.png"></img></a>
                    </div>

                </div>

                <div class="projectRight">
                    <div class="projectImage">
                        <img src="${projectImagePath + imageName}">
                    </div>
                </div>
            </div>
        `
    }else{
        html = `
            <div class="project">
                <div class="projectLeft">

                    <h3 class="projectTitle">${title}</h3>
                    <p class="projectDescription">${description}</p>
                    <p class="projectDate">${date}</p>

                    <div class="projectLinks">
                        <a class="githubLink" target="_blank" href="${githubLink}"><img src="./images/gitIcon.png"></img></a>
                    </div>

                </div>

                <div class="projectRight">
                    <div class="projectImage">
                        <img src="${projectImagePath + imageName}">
                    </div>
                </div>
            </div>
        `
    }

    return html;
}

// ---- project image scroll effect ----
// As the card moves up the screen, the image inside it slides from its top
// to its bottom edge. Listeners are registered ONCE; elements are looked up fresh each frame.

function updateProjectImages() {
    const windowHeight = window.innerHeight;

    document.querySelectorAll('.projectImage').forEach(container => {
        const img = container.querySelector('img');
        if (!img || !img.offsetHeight) return; // not loaded yet

        const diff = img.offsetHeight - container.offsetHeight;
        if (diff <= 0) {
            img.style.transform = 'translate3d(0, 0, 0)';
            return;
        }

        const rect = container.getBoundingClientRect();

        // 0 when the container enters the bottom of the screen, 1 when it leaves the top
        let progress = (windowHeight - rect.top) / (windowHeight + rect.height);
        progress = Math.max(0, Math.min(1, progress));

        img.style.transform = `translate3d(0, ${-diff * progress}px, 0)`;
    });
}

let imageUpdateQueued = false;
function requestImageUpdate() {
    if (imageUpdateQueued) return;
    imageUpdateQueued = true;
    requestAnimationFrame(() => {
        imageUpdateQueued = false;
        updateProjectImages();
    });
}

// if an image isn't loaded yet, update as soon as it is
function watchProjectImages(root) {
    root.querySelectorAll('.projectImage img').forEach(img => {
        if (!img.complete) {
            img.addEventListener('load', requestImageUpdate, { once: true });
        }
    });
}

window.addEventListener('scroll', requestImageUpdate, { passive: true });
window.addEventListener('resize', requestImageUpdate);

function enableSwitchButtons(){

    const arrowLeft = document.getElementById("arrowLeft");
    const arrowRight = document.getElementById("arrowRight");

    if (arrowLeft && arrowRight) {
        arrowLeft.addEventListener("click", switchProject);

        arrowRight.addEventListener("click", switchProject);
    }
}

function disableSwitchButtons() {
    const arrowLeft = document.getElementById("arrowLeft");
    const arrowRight = document.getElementById("arrowRight");

    if (arrowLeft && arrowRight) {
        arrowLeft.removeEventListener("click", switchProject);
        arrowRight.removeEventListener("click", switchProject);
    }
}

function projectDotsSetup(){
    const dotsContainer = document.getElementById("projectsDots");

    dotsContainer.innerHTML = ""; 

    const numberOfProjects = projectsJson[currentProjectType].length;

    for(let i = 0; i < numberOfProjects; i++){
        const dot = document.createElement("div");
        dot.classList.add("projectDot");
        if(i === currentProjectIndex){
            dot.classList.add("projectDotActive");
        }
        dotsContainer.appendChild(dot);
    }
}

function switchActiveDot(){
    const dots = document.querySelectorAll(".projectDot");

    dots.forEach((dot, index) => {
        if(index === currentProjectIndex){
            dot.classList.add("projectDotActive");
        }else{
            dot.classList.remove("projectDotActive");
        }
    });
}

// ---- swipe left/right on touch screens ----
// swipe left = next project, swipe right = previous. Mostly-vertical swipes are
// ignored so the page still scrolls normally.

let swipeStartX = 0;
let swipeStartY = 0;
let swipeTracking = false;

projectsCarousel.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
        swipeTracking = false;
        return;
    }
    swipeStartX = e.touches[0].clientX;
    swipeStartY = e.touches[0].clientY;
    swipeTracking = true;
}, { passive: true });

projectsCarousel.addEventListener('touchcancel', () => {
    swipeTracking = false;
}, { passive: true });

projectsCarousel.addEventListener('touchend', (e) => {
    if (!swipeTracking) return;
    swipeTracking = false;

    if (!canSwitchProjectType || !projectsJson) return; // mid-animation or not loaded yet

    const dx = e.changedTouches[0].clientX - swipeStartX;
    const dy = e.changedTouches[0].clientY - swipeStartY;

    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    slideToProject(dx < 0 ? 'right' : 'left');
}, { passive: true });

setupProjects();