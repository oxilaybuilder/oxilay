// Shared by the editor and Site Settings. Only commit on gesture completion.
window.OxilayColor = ( () => {
	function el( tag, attrs, ...children ) {
		const node = document.createElement( tag );
		for ( const [ key, value ] of Object.entries( attrs ) ) {
			node.setAttribute( key, value );
		}
		node.append( ...children );
		return node;
	}
	function button( title, fn ) {
		const node = el( 'button', { type: 'button' }, title );
		node.onclick = fn;
		return node;
	}
	// Store alpha in CSS hex so the REST schema, global fallback and browser
	// all consume the same value. Preserve the exact byte on an RGB-only edit.
	function splitHex( value ) {
		if ( value === 'transparent' ) {
			return [ '#000000', 0 ];
		}
		if ( ! /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test( value ) ) {
			return [ '', 255 ];
		}
		const full =
			value.length <= 5
				? '#' + [ ...value.slice( 1 ) ].map( ( c ) => c + c ).join( '' )
				: value;
		return [
			full.slice( 0, 7 ),
			full.length === 9 ? parseInt( full.slice( 7 ), 16 ) : 255,
		];
	}
	const hexByte = ( n ) => Math.round( n ).toString( 16 ).padStart( 2, '0' );
	const withAlpha = ( rgb, byte ) =>
		rgb + ( byte === 255 ? '' : hexByte( byte ) );

	function rgbChannels( hex ) {
		return [ 1, 3, 5 ].map( ( start ) =>
			parseInt( hex.slice( start, start + 2 ), 16 )
		);
	}
	function toHsl( hex ) {
		const [ r, g, b ] = rgbChannels( hex ).map( ( c ) => c / 255 );
		const high = Math.max( r, g, b );
		const low = Math.min( r, g, b );
		const delta = high - low;
		const lightness = ( high + low ) / 2;
		let hue = 0;
		let saturation = 0;
		if ( delta ) {
			saturation = delta / ( 1 - Math.abs( 2 * lightness - 1 ) );
			if ( high === r ) {
				hue = ( g - b ) / delta;
			} else if ( high === g ) {
				hue = ( b - r ) / delta + 2;
			} else {
				hue = ( r - g ) / delta + 4;
			}
		}
		return [
			( hue * 60 + 360 ) % 360,
			saturation * 100,
			lightness * 100,
		].map( ( n ) => Math.round( n * 10 ) / 10 );
	}
	function fromHsl( [ h, s, l ] ) {
		const lightness = l / 100;
		const amplitude = ( s / 100 ) * Math.min( lightness, 1 - lightness );
		return [ 0, 8, 4 ].map( ( n ) => {
			const k = ( n + h / 30 ) % 12;
			const wave = Math.max( -1, Math.min( k - 3, 9 - k, 1 ) );
			return ( lightness - amplitude * wave ) * 255;
		} );
	}

	function panelFor( trigger, name, commit, reset, close ) {
		let [ rgb, alpha ] = splitHex( trigger.dataset.color );
		rgb = rgb || '#000000';
		const initial = withAlpha( rgb, alpha );
		const panel = el( 'div', { class: 'ox-spectrum' } );
		const area = el(
			'div',
			{
				class: 'ox-spectrum-map',
				tabindex: 0,
				role: 'group',
				'aria-label':
					name +
					' saturation and brightness. Use the arrow keys to adjust.',
			},
			el( 'span', {} )
		);
		const hue = el( 'input', {
			type: 'range',
			class: 'ox-spectrum-hue',
			min: 0,
			max: 360,
			step: 1,
			'aria-label': name + ' hue',
		} );
		const original = button( '', () => {
			[ rgb, alpha ] = splitHex( initial );
			apply();
		} );
		original.title = 'Restore original color';
		original.setAttribute( 'aria-label', original.title );
		original.style.setProperty( '--chip', initial );
		const output = el( 'span', { 'aria-hidden': true } );
		const sample = el(
			'div',
			{ class: 'ox-spectrum-proof' },
			original,
			output
		);
		let sat = 0,
			bright = 0,
			angle = 0;
		function readMap() {
			const channels = rgbChannels( rgb );
			const max = Math.max( ...channels ),
				min = Math.min( ...channels );
			bright = max / 255;
			sat = max ? ( max - min ) / max : 0;
			if ( sat ) {
				angle = toHsl( rgb )[ 0 ];
			}
		}
		function writeMap() {
			const c = bright * sat;
			const l = bright - c / 2;
			const hsl = [
				angle,
				l > 0 && l < 1 ? ( 50 * c ) / Math.min( l, 1 - l ) : 0,
				l * 100,
			];
			rgb = '#' + fromHsl( hsl ).map( hexByte ).join( '' );
			sync();
		}
		const clamp = ( n ) => Math.max( 0, Math.min( 1, n ) );
		function move( e ) {
			const rect = area.getBoundingClientRect();
			sat = clamp( ( e.clientX - rect.left ) / rect.width );
			bright = clamp( 1 - ( e.clientY - rect.top ) / rect.height );
			writeMap();
			apply( false, false );
		}
		area.onpointerdown = ( e ) => {
			if ( ! e.isPrimary || e.button !== 0 ) {
				return;
			}
			area.setPointerCapture( e.pointerId );
			move( e );
		};
		area.onpointermove = ( e ) => {
			if ( area.hasPointerCapture( e.pointerId ) ) {
				move( e );
			}
		};
		area.onpointerup = ( e ) => {
			if ( area.hasPointerCapture( e.pointerId ) ) {
				move( e );
				apply( false );
			}
		};
		area.onpointercancel = () => apply( false );
		area.onkeydown = ( e ) => {
			const step = e.shiftKey ? 0.1 : 0.01;
			const delta = {
				ArrowUp: [ 0, step ],
				ArrowDown: [ 0, -step ],
				ArrowLeft: [ -step, 0 ],
				ArrowRight: [ step, 0 ],
			}[ e.key ];
			if ( ! delta ) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			sat = clamp( sat + delta[ 0 ] );
			bright = clamp( bright + delta[ 1 ] );
			writeMap();
			apply( false );
		};
		hue.oninput = () => {
			angle = hue.valueAsNumber;
			writeMap();
			apply( false, false );
		};
		hue.onchange = () => apply( false );
		const code = el( 'input', {
			type: 'text',
			maxlength: 16,
			'aria-label': name + ' hex',
			spellcheck: false,
		} );
		const fields = el( 'div', { class: 'ox-spectrum-values' }, code );

		const format = el( 'select', { 'aria-label': name + ' format' } );
		for ( const key of [ 'hex', 'rgb', 'hsl' ] ) {
			format.add( new Option( key.toUpperCase(), key ) );
		}
		format.onchange = () => showChannels( format.value );
		function showChannels( model ) {
			if ( model === 'hex' ) {
				fields.replaceChildren( code );
				return;
			}
			const hsl = model === 'hsl';
			const labels = hsl
				? [ 'Hue °', 'Saturation %', 'Lightness %' ]
				: [ 'Red', 'Green', 'Blue' ];
			const limits = hsl ? [ 360, 100, 100 ] : [ 255, 255, 255 ];
			const values = hsl ? toHsl( rgb ) : rgbChannels( rgb );
			const inputs = labels.map( ( title, i ) => {
				const input = el( 'input', {
					type: 'number',
					min: 0,
					max: limits[ i ],
					step: hsl ? 0.1 : 1,
					'aria-label': name + ' ' + title,
				} );
				input.value = values[ i ];
				input.onchange = () => {
					if ( input.value === '' || ! input.reportValidity() ) {
						input.value = values[ i ];
						return;
					}
					values[ i ] = input.valueAsNumber;
					const channels = hsl ? fromHsl( values ) : values;
					rgb = '#' + channels.map( hexByte ).join( '' );
					angle = hsl ? values[ 0 ] : angle;
					apply( true, false );
				};
				return el( 'label', {}, title, input );
			} );
			fields.replaceChildren( ...inputs );
		}
		const track = el( 'input', {
			type: 'range',
			min: 0,
			max: 100,
			step: 1,
			'aria-label': name + ' alpha slider',
		} );
		const percent = el( 'input', {
			type: 'number',
			min: 0,
			max: 100,
			step: 1,
			'aria-label': name + ' alpha',
		} );

		function sync() {
			const value = withAlpha( rgb, alpha );
			code.value = value;
			code.setCustomValidity( '' );
			hue.value = angle;
			percent.value = track.value = String(
				Math.round( ( alpha * 100 ) / 255 )
			);
			panel.style.setProperty( '--solid', rgb );
			output.style.setProperty( '--chip', value );
			output.title = value;
			area.style.setProperty( '--hue', angle );
			area.firstChild.style.left = sat * 100 + '%';
			area.firstChild.style.top = ( 1 - bright ) * 100 + '%';
			area.title =
				'Saturation ' +
				Math.round( sat * 100 ) +
				'%, brightness ' +
				Math.round( bright * 100 ) +
				'%';
		}
		function apply( recalculate = true, channels = true ) {
			if ( recalculate ) {
				readMap();
			}
			sync();
			if ( channels && format.value !== 'hex' ) {
				showChannels( format.value );
			}
			commit( code.value );
			trigger.dispatchEvent(
				new CustomEvent( 'oxilay-pick', { bubbles: true } )
			);
		}
		code.oninput = () => code.setCustomValidity( '' );
		code.onchange = () => {
			const text = code.value.trim().replace( /^([0-9a-f]+)$/i, '#$1' );
			const parsed = splitHex( text );
			const next = parsed[ 0 ];
			if ( ! next ) {
				code.setCustomValidity(
					'Use a hex color, for example #156faf80.'
				);
				code.reportValidity();
				return;
			}
			rgb = next;
			if (
				text.length === 5 ||
				text.length === 9 ||
				text === 'transparent'
			) {
				alpha = parsed[ 1 ];
			}
			apply();
		};
		track.oninput = () => {
			alpha = Math.round( ( Number( track.value ) * 255 ) / 100 );
			sync();
			apply( false, false );
		};
		track.onchange = track.oninput;
		percent.onchange = () => {
			if ( percent.value === '' || ! percent.reportValidity() ) {
				sync();
				return;
			}
			track.value = percent.value;
			track.onchange();
		};

		const actions = el(
			'div',
			{ class: 'ox-spectrum-actions' },
			button( 'Transparent', () => {
				alpha = 0;
				apply( false, false );
			} ),
			button( 'Opaque', () => {
				alpha = 255;
				apply( false, false );
			} )
		);
		if ( reset ) {
			actions.append(
				button( 'Reset', () => {
					close( true );
					reset();
				} )
			);
		}
		panel.append(
			area,
			el(
				'div',
				{ class: 'ox-spectrum-bars' },
				sample,
				hue,
				el( 'div', { class: 'ox-spectrum-alpha' }, track )
			),
			el(
				'div',
				{ class: 'ox-spectrum-model' },
				format,
				el( 'label', {}, 'Alpha', percent, '%' )
			),
			fields,
			actions
		);
		readMap();
		sync();
		return panel;
	}
	return { panelFor, splitHex, withAlpha };
} )();
