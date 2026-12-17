/* global oxilayConditions */
( () => {
	const dialog = document.querySelector( '#ox-conditions' );
	if ( ! dialog ) {
		return;
	}
	const get = ( selector ) => dialog.querySelector( selector );
	const rows = get( '[data-rules]' ),
		add = get( '[data-add-rule]' ),
		save = get( '[type=submit]' ),
		cancel = get( '[data-cancel]' ),
		error = get( '[role=alert]' ),
		info = get( '[role=status]' );
	let data,
		trigger,
		saving = false;
	async function request( button, body ) {
		const response = await fetch(
			oxilayConditions.endpoint + button.dataset.conditions,
			{
				method: body ? 'POST' : 'GET',
				headers: {
					'X-WP-Nonce': oxilayConditions.nonce,
					'Content-Type': 'application/json',
				},
				body: body ? JSON.stringify( body ) : undefined,
				cache: 'no-store',
			}
		);
		const result = await response.json();
		if ( ! response.ok ) {
			throw Error(
				result.message || 'Unable to load display conditions.'
			);
		}
		return result;
	}
	function row( rule ) {
		const group = document.createElement( 'div' );
		group.className = 'ox-condition';
		function dropdown( label, choices, current ) {
			const select = document.createElement( 'select' );
			select.setAttribute( 'aria-label', label );
			for ( const [ key, name ] of choices ) {
				select.add( new Option( name, key ) );
			}
			select.value = String( current );
			group.append( select );
			return select;
		}
		const single = data.location === 'single';
		const mode = dropdown(
			'Condition',
			[
				[ 'include', 'Include' ],
				[ 'exclude', 'Exclude' ],
			],
			rule.mode
		);
		const choices = [
			[ 'all', single ? 'All posts' : 'Entire site' ],
			[ 'entry', single ? 'Specific post' : 'Page or post' ],
		];
		if ( single ) {
			choices.push( [ 'category', 'Post category' ] );
		}
		const target = dropdown( 'Applies to', choices, rule.target );
		const entry = dropdown( 'Select target', [], rule.id );
		function targets( id ) {
			entry.replaceChildren();
			entry.hidden = target.value === 'all';
			entry.disabled = entry.hidden;
			entry.required = ! entry.hidden;
			if ( entry.hidden ) {
				return;
			}
			entry.add( new Option( 'Choose…', '' ) );
			if ( target.value === 'category' ) {
				for ( const [ key, name ] of Object.entries(
					data.categories
				) ) {
					entry.add( new Option( name, key ) );
				}
			} else {
				for ( const post of data.entries ) {
					if ( ! single || post.type === 'post' ) {
						entry.add(
							new Option(
								( post.label || 'Untitled' ) +
									' · ' +
									post.type +
									' #' +
									post.id,
								post.id
							)
						);
					}
				}
			}
			entry.value = id ? String( id ) : '';
			if ( entry.selectedIndex < 0 ) {
				entry.selectedIndex = 0;
			}
		}
		targets( rule.id );
		target.onchange = () => targets( 0 );
		const remove = document.createElement( 'button' );
		remove.type = 'button';
		remove.className = 'ox-btn';
		remove.textContent = 'Remove';
		remove.onclick = () => {
			group.remove();
			add.focus();
		};
		group.append( remove );
		rows.append( group );
		return mode;
	}
	for ( const button of document.querySelectorAll( '[data-conditions]' ) ) {
		button.onclick = async () => {
			trigger = button;
			rows.replaceChildren();
			error.textContent = '';
			get( '[data-template]' ).textContent = trigger
				.closest( '.ox-entry' )
				.querySelector( '.ox-title' ).textContent;
			info.textContent = 'Loading conditions…';
			add.hidden = save.hidden = true;
			dialog.showModal();
			try {
				const current = await request( button );
				if ( ! dialog.open || trigger !== button ) {
					return;
				}
				data = current;
				if ( data.location === '404' ) {
					info.textContent =
						'This template applies only to 404 requests.';
					return;
				}
				info.textContent =
					( data.published && ! data.hasDraft
						? 'Saving updates the live site immediately.'
						: 'Draft only. Publish in the editor to apply these rules.' ) +
					' Exclusions take priority.';
				add.hidden = save.hidden = false;
				data.rules.forEach( row );
				rows.querySelector( 'select' )?.focus();
			} catch ( e ) {
				error.textContent = e.message;
			}
		};
	}
	cancel.onclick = () => dialog.close();
	dialog.oncancel = ( e ) => {
		if ( saving ) {
			e.preventDefault();
		}
	};
	dialog.onclose = () => {
		trigger?.focus();
		trigger = null;
	};
	add.onclick = () =>
		row( {
			mode: rows.children.length ? 'exclude' : 'include',
			target: rows.children.length ? 'entry' : 'all',
			id: 0,
		} ).focus();
	get( 'form' ).onsubmit = async ( e ) => {
		e.preventDefault();
		if ( saving || ! data || save.hidden ) {
			return;
		}
		const rules = Array.from( rows.children, ( group ) => {
			const [ mode, target, entry ] = group.querySelectorAll( 'select' );
			return {
				mode: mode.value,
				target: target.value,
				id: Number( entry.value ),
			};
		} );
		if ( ! rules.some( ( rule ) => rule.mode === 'include' ) ) {
			error.textContent = 'Add an include condition.';
			return;
		}
		if (
			rules.some(
				( rule ) => rule.target === 'all' && rule.mode === 'exclude'
			)
		) {
			error.textContent =
				'Excluding everything hides this template. Choose a specific target.';
			return;
		}
		if (
			new Set( rules.map( ( rule ) => rule.target + '/' + rule.id ) )
				.size !== rules.length
		) {
			error.textContent = 'Use each target only once.';
			return;
		}
		error.textContent = '';
		saving = true;
		for ( const input of get( 'form' ).elements ) {
			input.disabled = true;
		}
		try {
			const updated = await request( trigger, {
				rules,
				revision: data.revision,
			} );
			const summary = trigger
				.closest( '.ox-entry' )
				.querySelector( '[data-rule-summary]' );
			summary.setAttribute( 'role', 'status' );
			summary.textContent =
				( updated.hasDraft ? 'Draft · ' : '' ) + updated.summary;
			dialog.close();
		} catch ( err ) {
			error.textContent = err.message;
		} finally {
			saving = false;
			for ( const input of get( 'form' ).elements ) {
				input.disabled = input.hidden;
			}
		}
	};
} )();
