import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_PROFILE } from '../../core/site-profile';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.css'
})
export class Footer {
  readonly year = new Date().getFullYear();
  readonly site = SITE_PROFILE;
  get activeSocialCount(): number {
    return this.site.socialLinks.filter(profile => profile.url.trim().length > 0).length;
  }
}
