import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_PROFILE } from '../../core/site-profile';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './about.html',
  styleUrl: './about.css'
})
export class About {
  readonly site = SITE_PROFILE;
}
