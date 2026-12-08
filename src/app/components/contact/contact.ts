import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { inject } from '@angular/core';
import { SITE_PROFILE } from '../../core/site-profile';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './contact.html',
  styleUrl: './contact.css'
})
export class Contact {
  readonly site = SITE_PROFILE;
  // Safe because this is a fixed URL maintained in application source, never user input.
  readonly mapUrl = inject(DomSanitizer).bypassSecurityTrustResourceUrl(SITE_PROFILE.locationMap);
}
