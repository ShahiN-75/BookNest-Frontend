import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

// Gives every route a browser tab title such as "Rooms | BookNest"
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {

  private title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const pageTitle = this.buildTitle(snapshot);
    this.title.setTitle(pageTitle ? `${pageTitle} | BookNest` : 'BookNest');
  }
}
