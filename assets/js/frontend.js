( () => {
	const selector = '.oxilay-element[data-oxilay-key][data-widget]';
	let menuId = 0;
	const mounted = new WeakSet();
	const cleanups = new WeakMap();
	const motion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const entering =
		window.IntersectionObserver &&
		new IntersectionObserver( ( entries ) => {
			for ( const entry of entries ) {
				if ( entry.isIntersecting ) {
					entry.target.removeAttribute( 'data-oxilay-wait' );
					entering.unobserve( entry.target );
				}
			}
		} );
	const root = document.documentElement;
	const key = root.dataset.oxilayModeKey;
	const switchSelector = '[data-widget="color-mode"] [data-oxilay-choice]';
	const toggleSelector = '[data-widget="mode-toggle"] [data-oxilay-toggle]';
	const scheme = window.matchMedia( '(prefers-color-scheme: dark)' );
	function isDark() {
		const mode =
			root.dataset.oxilayMode ||
			getComputedStyle( root )
				.getPropertyValue( '--oxilay-default-mode' )
				.trim();
		return mode === 'dark' || ( mode === 'system' && scheme.matches );
	}
	function syncChoices( scope ) {
		const controls = scope.querySelectorAll(
			toggleSelector + ',' + switchSelector
		);
		if ( ! controls.length ) {
			return;
		}
		const effective = isDark() ? 'dark' : 'light';
		for ( const control of controls ) {
			const choice = control.dataset.oxilayChoice;
			const current =
				root.dataset.oxilayMode ||
				( control.parentElement.querySelector(
					'[data-oxilay-choice="default"]'
				)
					? 'default'
					: effective );
			const selected = choice ? current === choice : effective === 'dark';
			control.setAttribute(
				choice ? 'aria-pressed' : 'aria-checked',
				String( selected )
			);
			for ( const part of control.querySelectorAll( '[data-part]' ) ) {
				part.toggleAttribute(
					'data-oxilay-on',
					part.dataset.mode
						? part.dataset.mode === effective
						: selected
				);
			}
		}
	}
	function setMode( mode ) {
		if ( mode === 'dark' || mode === 'light' ) {
			root.dataset.oxilayMode = mode;
		} else {
			delete root.dataset.oxilayMode;
		}
	}
	document.addEventListener( 'oxilay-palette-preview', () =>
		syncChoices( document )
	);
	scheme.addEventListener( 'change', () => syncChoices( document ) );
	new MutationObserver( () => syncChoices( document ) ).observe( root, {
		attributeFilter: [ 'data-oxilay-mode' ],
	} );
	if ( key ) {
		window.addEventListener( 'storage', ( event ) => {
			if ( event.key === key || event.key === null ) {
				setMode( event.newValue );
			}
		} );
	}
	document.addEventListener( 'click', ( event ) => {
		const option = event.target.closest(
			switchSelector + ',' + toggleSelector
		);
		if ( ! option || document.body.classList.contains( 'editing' ) ) {
			return;
		}
		setMode(
			option.dataset.oxilayChoice || ( isDark() ? 'light' : 'dark' )
		);
		if ( key ) {
			try {
				if ( root.dataset.oxilayMode ) {
					localStorage.setItem( key, root.dataset.oxilayMode );
				} else {
					localStorage.removeItem( key );
				}
			} catch {
				/* Storage can be disabled. The current page still switches. */
			}
		}
	} );
	function visit( element, mount ) {
		if ( element.nodeType !== 1 ) {
			return;
		}
		for ( const widget of [
			element,
			...element.querySelectorAll( selector ),
		] ) {
			if (
				! widget.matches( selector ) ||
				widget.isConnected !== mount ||
				mounted.has( widget ) === mount
			) {
				continue;
			}
			if ( mount ) {
				mounted.add( widget );
			} else {
				mounted.delete( widget );
			}
			if ( mount ) {
				if ( widget.dataset.widget === 'navigation' ) {
					const nav = widget.querySelector( ':scope > .oxilay-nav' );
					if ( nav ) {
						cleanups.set( widget, initMenu( nav ) );
					}
				}
				if ( widget.dataset.widget === 'carousel' ) {
					const carousel = widget.querySelector(
						':scope > .oxilay-carousel'
					);
					if ( carousel ) {
						cleanups.set( widget, initCarousel( carousel ) );
					}
				}
				if (
					entering &&
					! motion.matches &&
					! document.body.classList.contains( 'editing' ) &&
					widget
						.querySelector( ':scope > style' )
						?.textContent.includes( 'animation-name:oxilay-' )
				) {
					widget.setAttribute( 'data-oxilay-wait', '' );
					entering.observe( widget );
				}
			} else {
				entering?.unobserve( widget );
				widget.removeAttribute( 'data-oxilay-wait' );
				cleanups.get( widget )?.();
				cleanups.delete( widget );
			}
			const event = mount ? 'elementReady' : 'elementRemoved';
			const type = widget.dataset.widget;
			if (
				mount &&
				( type === 'color-mode' || type === 'mode-toggle' )
			) {
				syncChoices( widget );
			}
			Oxilay.hooks.doAction( 'oxilay.' + event, widget, type );
			Oxilay.hooks.doAction( 'oxilay.' + event + '.' + type, widget );
		}
	}
	function start() {
		new MutationObserver( ( records ) => {
			for ( const record of records ) {
				record.removedNodes.forEach( ( node ) => visit( node, false ) );
				record.addedNodes.forEach( ( node ) => visit( node, true ) );
			}
		} ).observe( document.body, { childList: true, subtree: true } );
		visit( document.body, true );
	}
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', start, { once: true } );
	} else {
		setTimeout( start, 0 );
	}

	document.addEventListener( 'oxilay-select-tab', ( e ) =>
		activateTab( e.target )
	);
	function activateTab( tab, focus = false ) {
		const widget = tab.closest( '[data-widget="tabs"]' );
		if ( ! widget ) {
			return;
		}
		for ( const item of widget.querySelectorAll(
			':scope > [role=tablist] > [data-tab]'
		) ) {
			const selected = item === tab;
			item.setAttribute( 'aria-selected', String( selected ) );
			item.tabIndex = selected ? 0 : -1;
		}
		widget
			.querySelectorAll( ':scope > [role=tabpanel]' )
			.forEach( ( panel, i ) => {
				panel.hidden = i !== Number( tab.dataset.tab );
			} );
		if ( focus ) {
			tab.focus();
		}
	}
	function initCarousel( rootEl ) {
		if ( ! window.OxilaySwiper ) {
			return () => {};
		}
		const slides = [ ...rootEl.querySelectorAll( '[data-slide]' ) ];
		const dots = [ ...rootEl.querySelectorAll( '[data-goto]' ) ];
		const status = rootEl.querySelector( 'output' );
		const play = rootEl.querySelector( '[data-play]' );
		const editing = () => document.body.classList.contains( 'editing' );
		const speed = () =>
			motion.matches || rootEl.dataset.effect === 'none' ? 0 : 350;
		const events = new AbortController();
		const on = ( node, event, fn ) =>
			node.addEventListener( event, fn, { signal: events.signal } );
		const swiper = new window.OxilaySwiper(
			rootEl.querySelector( '.oxilay-slides' ),
			{
				rewind: true,
				autoHeight: true,
				observer: true,
				observeParents: true,
				speed: speed(),
				effect: rootEl.dataset.effect === 'fade' ? 'fade' : 'slide',
				fadeEffect: { crossFade: true },
				allowTouchMove: ! editing(),
				a11y: { enabled: false },
				autoplay: play
					? {
							enabled: false,
							delay: Number( rootEl.dataset.interval ) * 1000,
							disableOnInteraction: false,
					  }
					: false,
			}
		);
		let visible = ! window.IntersectionObserver,
			paused = motion.matches;
		function sync() {
			dots.forEach( ( dot, i ) =>
				dot.setAttribute(
					'aria-pressed',
					String( i === swiper.activeIndex )
				)
			);
			slides.forEach( ( slide, i ) => {
				slide.inert = i !== swiper.activeIndex;
			} );
			status.textContent = swiper.activeIndex + 1 + ' / ' + slides.length;
		}
		function schedule() {
			swiper.allowTouchMove = ! editing();
			swiper.params.speed = speed();
			if ( ! play ) {
				return;
			}
			play.hidden = editing();
			play.textContent = paused ? 'Play' : 'Pause';
			play.setAttribute(
				'aria-label',
				paused ? 'Play slideshow' : 'Pause slideshow'
			);
			status.setAttribute( 'aria-live', paused ? 'polite' : 'off' );
			const run =
				visible &&
				! paused &&
				! document.hidden &&
				! editing() &&
				! rootEl.matches( ':hover' );
			if ( run && ! swiper.autoplay.running ) {
				swiper.autoplay.start();
			}
			if ( ! run && swiper.autoplay.running ) {
				swiper.autoplay.stop();
			}
		}
		function pause() {
			paused = true;
			schedule();
		}
		swiper.on( 'slideChange', sync );
		swiper.on( 'sliderFirstMove', pause );
		on( rootEl, 'click', ( e ) => {
			const target = e.target.closest( 'button' );
			if ( ! target ) {
				return;
			}
			if ( target === play ) {
				paused = ! paused;
				schedule();
				return;
			}
			pause();
			if ( target.hasAttribute( 'data-goto' ) ) {
				swiper.slideTo( Number( target.dataset.goto ) );
			} else if ( target.dataset.step === '1' ) {
				swiper.slideNext();
			} else if ( target.dataset.step === '-1' ) {
				swiper.slidePrev();
			}
		} );
		on( rootEl, 'keydown', ( e ) => {
			if ( [ 'ArrowRight', 'ArrowLeft' ].includes( e.key ) ) {
				e.preventDefault();
				pause();
				if ( e.key === 'ArrowRight' ) {
					swiper.slideNext();
				} else {
					swiper.slidePrev();
				}
			}
		} );
		on( rootEl, 'focusin', ( e ) => {
			if ( e.target !== play ) {
				pause();
			}
		} );
		on( rootEl, 'mouseenter', schedule );
		on( rootEl, 'mouseleave', schedule );
		on( document, 'visibilitychange', schedule );
		on( motion, 'change', () => {
			if ( motion.matches ) {
				paused = true;
			}
			schedule();
		} );
		const observer =
			window.IntersectionObserver &&
			new IntersectionObserver( ( entries ) => {
				visible = entries[ 0 ].isIntersecting;
				schedule();
			} );
		observer?.observe( rootEl );
		const mode = new MutationObserver( schedule );
		mode.observe( document.body, {
			attributes: true,
			attributeFilter: [ 'class' ],
		} );
		sync();
		schedule();
		return () => {
			observer?.disconnect();
			mode.disconnect();
			events.abort();
			swiper.destroy( true, true );
		};
	}
	function initMenu( nav ) {
		const events = new AbortController();
		const on = ( node, event, fn ) =>
			node.addEventListener( event, fn, { signal: events.signal } );
		const list = nav.querySelector( ':scope > ul' );
		if ( ! list ) {
			return () => {};
		}
		const toggle = nav.querySelector( ':scope > [data-part=toggle]' );
		const edge = nav.dataset.breakpoint === 'Tablet' ? 1024 : 767;
		const small = window.matchMedia( '(max-width:' + edge + 'px)' );
		const mobile = () => toggle && small.matches;
		const entries = new Map();
		function collapse( parent = nav ) {
			for ( const [ item, button ] of entries ) {
				if ( parent.contains( item ) ) {
					button.setAttribute( 'aria-expanded', 'false' );
				}
			}
		}
		function close() {
			collapse();
			toggle?.setAttribute( 'aria-expanded', 'false' );
		}
		function open( item ) {
			for ( const sibling of item.parentElement.children ) {
				if ( sibling !== item ) {
					collapse( sibling );
				}
			}
			const button = entries.get( item );
			button.setAttribute( 'aria-expanded', 'true' );
			const sub = button.nextElementSibling;
			sub.classList.remove( 'ox-flip' );
			if (
				! mobile() &&
				sub.getBoundingClientRect().right >
					document.documentElement.clientWidth
			) {
				sub.classList.add( 'ox-flip' );
			}
		}
		if ( toggle ) {
			list.id = 'ox-menu-' + ++menuId;
			toggle.setAttribute( 'aria-controls', list.id );
			on( toggle, 'click', () => {
				if ( toggle.getAttribute( 'aria-expanded' ) === 'true' ) {
					close();
				} else {
					toggle.setAttribute( 'aria-expanded', 'true' );
				}
			} );
		}
		for ( const sub of list.querySelectorAll( 'li > ul' ) ) {
			const item = sub.parentElement;
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.dataset.part = 'indicator';
			sub.id = 'ox-sub-' + ++menuId;
			sub.dataset.part = 'submenu';
			button.setAttribute( 'aria-controls', sub.id );
			button.setAttribute(
				'aria-label',
				'Submenu: ' + ( item.querySelector( 'a' )?.textContent || '' )
			);
			button.setAttribute( 'aria-expanded', 'false' );
			sub.before( button );
			entries.set( item, button );
			const hover = ( e ) =>
				! mobile() &&
				nav.dataset.trigger === 'Hover' &&
				e.pointerType === 'mouse';
			on( item, 'pointerenter', ( e ) => {
				if ( hover( e ) ) {
					open( item );
				}
			} );
			on( item, 'pointerleave', ( e ) => {
				if (
					hover( e ) &&
					! item.contains( item.ownerDocument.activeElement )
				) {
					collapse( item );
				}
			} );
			on( button, 'click', () => {
				if ( button.getAttribute( 'aria-expanded' ) === 'true' ) {
					collapse( item );
				} else {
					open( item );
				}
			} );
			const link = item.querySelector( ':scope > a' );
			if ( link ) {
				on( link, 'click', ( e ) => {
					if ( [ '#', '' ].includes( link.getAttribute( 'href' ) ) ) {
						e.preventDefault();
						button.click();
					}
				} );
			}
		}
		on( nav, 'keydown', ( e ) => {
			if ( e.key !== 'Escape' ) {
				return;
			}
			const item = e.target.closest( 'li:has(> [aria-expanded=true])' );
			if ( entries.has( item ) ) {
				collapse( item );
				entries.get( item ).focus();
			} else {
				close();
				if ( mobile() ) {
					toggle.focus();
				}
			}
		} );
		on( nav, 'focusout', ( e ) => {
			if ( e.relatedTarget && ! nav.contains( e.relatedTarget ) ) {
				close();
			}
		} );
		on( document, 'pointerdown', ( e ) => {
			if ( ! nav.contains( e.target ) ) {
				close();
			}
		} );
		on( small, 'change', close );
		nav.classList.add( 'ox-ready' );
		return () => {
			events.abort();
			nav.classList.remove( 'ox-ready' );
			for ( const button of entries.values() ) {
				button.remove();
			}
		};
	}
	function zoomImage( link ) {
		const gallery = link.closest( '[data-widget=gallery]' );
		if ( ! gallery ) {
			return;
		}
		const links = [ ...gallery.querySelectorAll( '[data-oxilay-zoom]' ) ];
		let index = links.indexOf( link );
		const modal = document.createElement( 'dialog' );
		modal.className = 'oxilay-lightbox';
		modal.setAttribute( 'aria-label', 'Image viewer' );
		const picture = document.createElement( 'img' );
		const caption = document.createElement( 'p' );
		caption.setAttribute( 'aria-live', 'polite' );
		const controls = document.createElement( 'div' );
		function show( delta ) {
			index = ( index + delta + links.length ) % links.length;
			const current = links[ index ];
			picture.src = current.href;
			picture.alt = current.querySelector( 'img' ).alt;
			caption.textContent =
				current.parentElement.querySelector( 'figcaption' )
					?.textContent || picture.alt;
		}
		function action( label, handler ) {
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.textContent = label;
			button.onclick = handler;
			controls.append( button );
		}
		if ( links.length > 1 ) {
			action( 'Previous', () => show( -1 ) );
			action( 'Next', () => show( 1 ) );
		}
		action( 'Close', () => modal.close() );
		modal.append( picture, caption, controls );
		modal.onkeydown = ( e ) => {
			if ( e.key === 'ArrowLeft' ) {
				show( -1 );
			}
			if ( e.key === 'ArrowRight' ) {
				show( 1 );
			}
		};
		modal.onclick = ( e ) => {
			if ( e.target === modal ) {
				modal.close();
			}
		};
		modal.onclose = () => {
			modal.remove();
			link.focus( { preventScroll: true } );
		};
		document.body.append( modal );
		show( 0 );
		modal.showModal();
	}
	document.addEventListener( 'keydown', ( e ) => {
		const tab = e.target.closest( '[data-widget=tabs] [role=tab]' );
		if ( ! tab ) {
			return;
		}
		const list = tab.parentElement;
		const tabs = [ ...list.querySelectorAll( '[data-tab]' ) ];
		const vertical = list.getAttribute( 'aria-orientation' ) === 'vertical';
		const i = tabs.indexOf( tab );
		const keys = {
			Home: 0,
			End: tabs.length - 1,
			[ vertical ? 'ArrowUp' : 'ArrowLeft' ]: i - 1,
			[ vertical ? 'ArrowDown' : 'ArrowRight' ]: i + 1,
		};
		if ( Object.hasOwn( keys, e.key ) ) {
			e.preventDefault();
			activateTab(
				tabs[ ( keys[ e.key ] + tabs.length ) % tabs.length ],
				true
			);
		}
	} );
	document.addEventListener( 'click', ( e ) => {
		const tab = e.target.closest(
			'[data-widget=tabs] [role=tab][data-tab]'
		);
		if ( tab ) {
			activateTab( tab );
		}
		const link = e.target.closest( 'a[data-oxilay-zoom]' );
		if (
			link &&
			! e.defaultPrevented &&
			! e.ctrlKey &&
			! e.metaKey &&
			window.HTMLDialogElement
		) {
			e.preventDefault();
			zoomImage( link );
		}
	} );
} )();
