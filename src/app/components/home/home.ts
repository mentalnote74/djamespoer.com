import { Aside } from '../../layout/aside/aside';
import { Thingamajob } from '../thingamajob/thingamajob';
import { Component } from '@angular/core';
import { Carousel } from '../carousel/carousel';
import { CarouselSlide } from '../carousel/carousel-slide';
import { DeploymentHistory } from '../deployment-history/deployment-history';
import { Hero } from '../hero/hero';
import { PerspectiveCandidate } from '../perspective-candidate/perspective-candidate';
import { SwvShowcase } from '../swv-showcase/swv-showcase';

@Component({
  imports: [
    Aside,
    Thingamajob,
    Carousel,
    CarouselSlide,
    Hero,
    DeploymentHistory,
    PerspectiveCandidate,
    SwvShowcase,
  ],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {}
