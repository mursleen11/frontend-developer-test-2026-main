type IconProps = { className?: string };

function Svg({
	className = 'size-4',
	children,
}: IconProps & { children: React.ReactNode }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className={className}
		>
			{children}
		</svg>
	);
}

export const RefreshIcon = (p: IconProps) => (
	<Svg {...p}>
		<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
		<path d="M21 3v5h-5" />
	</Svg>
);

export const SearchIcon = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="11" cy="11" r="7" />
		<path d="m20 20-3.5-3.5" />
	</Svg>
);

export const StarIcon = (p: IconProps) => (
	<svg viewBox="0 0 24 24" aria-hidden="true" className={p.className}>
		<path
			fill="currentColor"
			d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.6l-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z"
		/>
	</svg>
);

export const AlertIcon = (p: IconProps) => (
	<Svg {...p}>
		<path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
		<path d="M12 9v4M12 17h.01" />
	</Svg>
);

export const CheckIcon = (p: IconProps) => (
	<Svg {...p}>
		<path d="m5 12.5 4.5 4.5L19 7.5" />
	</Svg>
);

export const ChevronIcon = (p: IconProps) => (
	<Svg {...p}>
		<path d="m9 6 6 6-6 6" />
	</Svg>
);

export const CameraOffIcon = (p: IconProps) => (
	<Svg {...p}>
		<path d="M2 2l20 20" />
		<path d="M9.5 4h5L16.5 7H20a2 2 0 0 1 2 2v8.5M16 20H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.5" />
		<path d="M14.1 14.1A3 3 0 1 1 9.9 9.9" />
	</Svg>
);
